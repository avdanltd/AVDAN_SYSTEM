"""Sending money back exactly once.

Paystack's refund API has no idempotency key, and a refund it has accepted cannot be taken back.
So the intent to refund is committed in a session of its own BEFORE Paystack is called: it survives
whatever then happens to the caller's transaction. Before anything is sent, Paystack is asked what
it has already refunded on that payment; if our refund is there it is adopted, not sent again.

    SENDING    committed, about to be sent (or the process died while sending)
    UNKNOWN    Paystack did not give a clear answer (timeout, 5xx)
    SUCCEEDED  Paystack has the refund
    FAILED     Paystack refused it, or has no trace of it: safe to send again
"""
from __future__ import annotations

import logging
import uuid
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import AppError
from services.payment.models import EscrowTransaction, RefundIntent, RefundIntentStatus
from services.payment.providers.base import PaymentProvider, RefundRecord

logger = logging.getLogger(__name__)

# How long after an attempt with no clear answer before "Paystack shows no refund" is believed.
RECONCILE_AFTER = timedelta(minutes=10)
# Sent to Paystack as the refund's merchant note, to tell apart the refunds on a shared payment.
_MARKER = "avdan-refund:"
_UNRESOLVED = (RefundIntentStatus.SENDING, RefundIntentStatus.UNKNOWN)


def _own_session(db: AsyncSession) -> AsyncSession:
    """A second connection to the same database, so that committing here neither commits the
    caller's work nor is undone by the caller's rollback."""
    return AsyncSession(bind=db.bind, expire_on_commit=False, autoflush=False)


async def _intent(session: AsyncSession, escrow_id: uuid.UUID) -> RefundIntent | None:
    return (await session.execute(
        select(RefundIntent).where(RefundIntent.escrow_id == escrow_id).with_for_update()
    )).scalar_one_or_none()


async def _refunds_for(
    session: AsyncSession, escrow: EscrowTransaction, provider: PaymentProvider
) -> list[RefundRecord]:
    """The refunds Paystack holds that may be this escrow's: those carrying its marker, otherwise
    unmarked ones (made by hand, or before markers) that no other order has claimed. One payment
    can cover several orders, so another order's refund must not count."""
    live = [r for r in await provider.list_refunds(escrow.provider_ref) if r.status != "failed"]
    marked = [r for r in live if _MARKER + str(escrow.id) in r.note]
    if marked:
        return marked
    claimed = {
        (metadata or {}).get("refund_ref")
        for metadata in (await session.execute(
            select(EscrowTransaction.provider_metadata).where(
                EscrowTransaction.provider == escrow.provider,
                EscrowTransaction.provider_ref == escrow.provider_ref,
                EscrowTransaction.id != escrow.id,
            )
        )).scalars().all()
    }
    return [r for r in live if _MARKER not in r.note and r.refund_ref not in claimed]


def _cooling_off(intent: RefundIntent) -> bool:
    return (
        intent.status in _UNRESOLVED
        and intent.attempted_at is not None
        and datetime.now(UTC) - intent.attempted_at < RECONCILE_AFTER
    )


def _outcome_unknown() -> AppError:
    minutes = int(RECONCILE_AFTER.total_seconds() // 60)
    return AppError(
        502, "REFUND_OUTCOME_UNKNOWN",
        "Paystack did not confirm whether this refund went through, so it has not been sent again. "
        f"Try again in {minutes} minutes: we will check with Paystack first.",
    )


def _already_sent(amount_kobo: int) -> AppError:
    return AppError(
        409, "REFUND_ALREADY_SENT",
        f"A refund of ₦{amount_kobo / 100:,.2f} has already been sent to Paystack for this payment. "
        "Complete it with that amount, or check the refund in the Paystack dashboard.",
    )


async def send_refund(
    db: AsyncSession,
    escrow: EscrowTransaction,
    amount_kobo: int,
    provider: PaymentProvider,
    *,
    reason: str,
    requested_by: str | None = None,
) -> str:
    """Refund `amount_kobo` of this escrow's payment, at most once, and return Paystack's refund id.
    The caller records the result on the escrow and the order in its own transaction; if that is
    lost, calling again returns the same refund without moving more money."""
    async with _own_session(db) as session:
        intent = await _intent(session, escrow.id)
        if intent and intent.status == RefundIntentStatus.SUCCEEDED:
            if intent.amount_kobo != amount_kobo:
                raise _already_sent(intent.amount_kobo)
            assert intent.refund_ref
            return intent.refund_ref

        # Raises if Paystack cannot be asked: never send without knowing what is already there.
        found = await _refunds_for(session, escrow, provider)
        match = next((r for r in found if r.amount_kobo == amount_kobo), None)
        if found and not match:
            raise _already_sent(found[0].amount_kobo)
        if not match and intent and _cooling_off(intent):
            raise _outcome_unknown()

        if not intent:
            intent = RefundIntent(
                escrow_id=escrow.id, order_id=escrow.order_id, provider=escrow.provider,
                provider_ref=escrow.provider_ref, attempts=0,
            )
            session.add(intent)
        intent.amount_kobo = amount_kobo
        intent.reason = reason
        intent.requested_by = uuid.UUID(requested_by) if requested_by else None
        intent.error = None
        if match:
            intent.status, intent.refund_ref = RefundIntentStatus.SUCCEEDED, match.refund_ref
        else:
            intent.status, intent.refund_ref = RefundIntentStatus.SENDING, None
            intent.attempts += 1
            intent.attempted_at = datetime.now(UTC)
        try:
            await session.commit()
        except IntegrityError as exc:  # someone else created the intent a moment ago
            raise AppError(409, "REFUND_IN_PROGRESS", "This refund is already being processed") from exc
        if match:
            logger.warning("Refund for escrow %s was already at Paystack: not sent again", escrow.id)
            return match.refund_ref

        try:
            result = await provider.refund(escrow.provider_ref, amount_kobo, _MARKER + str(escrow.id))
        except Exception as exc:
            refused = isinstance(exc, AppError) and exc.code == "REFUND_FAILED"
            intent.status = RefundIntentStatus.FAILED if refused else RefundIntentStatus.UNKNOWN
            intent.error = str(exc.message if isinstance(exc, AppError) else type(exc).__name__)[:500]
            await session.commit()
            if refused:
                raise
            logger.error("Refund outcome unknown for escrow %s: %s", escrow.id, intent.error)
            raise _outcome_unknown() from exc

        intent.status, intent.refund_ref = RefundIntentStatus.SUCCEEDED, result.refund_ref
        await session.commit()
        return result.refund_ref


async def assert_not_refunded(
    db: AsyncSession, escrow: EscrowTransaction, provider: Callable[[], PaymentProvider]
) -> None:
    """Called before an escrow's money is given to anyone else. Refuses if a refund has been, or may
    have been, sent for it, even though the escrow itself still reads as held."""
    async with _own_session(db) as session:
        intent = await _intent(session, escrow.id)
        if not intent or intent.status == RefundIntentStatus.FAILED:
            return
        if intent.status in _UNRESOLVED and not _cooling_off(intent):
            if not await _refunds_for(session, escrow, provider()):
                intent.status = RefundIntentStatus.FAILED
                intent.error = "Paystack has no record of this refund"
                await session.commit()
                return
        raise _already_sent(intent.amount_kobo)
