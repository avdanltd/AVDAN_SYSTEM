"""Payment service — escrow logic, payment initiation, refunds."""
from __future__ import annotations

import logging
import uuid

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.config import settings
from core.exceptions import AppError, ForbiddenException, NotFoundException, ValidationException
from core.permissions import can
from services.orders.models import Order
from services.orders.service import OrderService
from services.orders.state_machine import OrderStatus
from services.payment.models import EscrowStatus, EscrowTransaction
from services.payment.providers.registry import get_provider
from services.payment.refunds import assert_not_refunded, send_refund

logger = logging.getLogger(__name__)


class PaymentService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def initiate_payment(
        self, order_id: str, customer_id: str, is_mobile: bool = False
    ) -> tuple[str, str, str]:
        """Returns (payment_url, reference, escrow_id)."""
        order = await self._get_order(order_id)

        if str(order.customer_id) != customer_id:
            raise ForbiddenException("Access denied")
        if order.status != OrderStatus.PENDING:
            raise AppError(400, "INVALID_STATE", "Order must be PENDING to initiate payment")

        # Prevent double-initiation
        existing = await self._get_escrow_for_order(order_id)
        if existing and existing.status in (EscrowStatus.HELD, EscrowStatus.RELEASED):
            raise AppError(400, "ALREADY_PAID", "Order has already been paid")

        # Get customer email for Paystack
        from services.auth.models import User
        user_result = await self.db.execute(
            select(User).where(User.id == order.customer_id)
        )
        user = user_result.scalar_one_or_none()
        if not user or not user.email:
            raise ValidationException("Customer email required for payment")

        provider = get_provider("paystack")
        # Mobile gets a deep link so the OS hands control back to the app when checkout finishes.
        # Web keeps an https URL — a custom scheme means nothing in a browser tab.
        callback_url = (
            settings.payment_callback_url_mobile if is_mobile else settings.payment_callback_url
        )
        # The customer pays the product total plus the rider's delivery fee — the delivery fee
        # is a pass-through to the rider, not vendor revenue, so it must be collected up front
        # rather than carved out of the vendor's cut later (see release_escrow).
        charge_amount_kobo = order.total_kobo + order.delivery_fee_kobo
        # The first attempt keeps the plain `avdan-<order>` reference. Every later attempt (the
        # customer pressing "proceed to payment" again) gets a fresh suffix, because Paystack
        # refuses to initialise a reference it has already seen.
        attempts = (await self.db.execute(
            select(func.count()).select_from(EscrowTransaction).where(
                EscrowTransaction.order_id == uuid.UUID(order_id)
            )
        )).scalar_one()
        charge = await provider.initiate_charge(
            order_id, charge_amount_kobo, user.email, callback_url,
            reference_suffix=uuid.uuid4().hex[:8] if attempts else None,
        )

        escrow = EscrowTransaction(
            order_id=uuid.UUID(order_id),
            provider="paystack",
            provider_ref=charge.reference,
            amount_kobo=charge_amount_kobo,
            status=EscrowStatus.INITIATED,
            provider_metadata={"payment_url": charge.payment_url},
        )
        self.db.add(escrow)
        await self.db.flush()
        return charge.payment_url, charge.reference, str(escrow.id)

    async def initiate_group_payment(
        self, order_ids: list[str], customer_id: str, is_mobile: bool = False
    ) -> tuple[str, str, list[str]]:
        """One payment for several orders (a cart across stores). Each order keeps its own escrow
        row, so release, refund and cancel work per order exactly as before; only the Paystack
        charge, and so the reference, is shared. Returns (payment_url, reference, escrow_ids)."""
        ids = list(dict.fromkeys(order_ids))
        if len(ids) < 2:
            raise ValidationException("Use the single-order payment for one order")
        orders = [await self._get_order(i) for i in ids]
        for order in orders:
            if str(order.customer_id) != customer_id:
                raise ForbiddenException("Access denied")
            if order.status != OrderStatus.PENDING:
                raise AppError(400, "INVALID_STATE", "Every order must be PENDING to pay for them together")
            existing = await self._get_escrow_for_order(str(order.id))
            if existing and existing.status in (EscrowStatus.HELD, EscrowStatus.RELEASED):
                raise AppError(400, "ALREADY_PAID", "An order here has already been paid")

        from services.auth.models import User
        user = (await self.db.execute(select(User).where(User.id == orders[0].customer_id))).scalar_one_or_none()
        if not user or not user.email:
            raise ValidationException("Customer email required for payment")

        provider = get_provider("paystack")
        callback_url = settings.payment_callback_url_mobile if is_mobile else settings.payment_callback_url
        amounts = [o.total_kobo + o.delivery_fee_kobo for o in orders]
        # A fresh suffix every time: a group reference has never been used before, and a retry must not collide.
        charge = await provider.initiate_charge(
            str(orders[0].id), sum(amounts), user.email, callback_url,
            reference_suffix="g" + uuid.uuid4().hex[:8],
        )
        escrow_ids: list[str] = []
        for order, amount in zip(orders, amounts):
            escrow = EscrowTransaction(
                order_id=order.id,
                provider="paystack",
                provider_ref=charge.reference,
                amount_kobo=amount,
                status=EscrowStatus.INITIATED,
                provider_metadata={"payment_url": charge.payment_url, "group_size": len(orders)},
            )
            self.db.add(escrow)
            await self.db.flush()
            escrow_ids.append(str(escrow.id))
        return charge.payment_url, charge.reference, escrow_ids

    async def handle_charge_success(
        self, provider_ref: str, raw_data: dict
    ) -> None:
        """Idempotent — safe to call multiple times with same reference. One reference can cover
        several orders (a cart across stores): each order is settled on its own, so one that can
        no longer take payment is refunded without holding up the others."""
        escrows = await self._get_escrows_by_ref("paystack", provider_ref)
        if not escrows:
            return  # unknown reference, ignore silently

        # Anything already settled must be skipped: a webhook re-delivered after release would
        # otherwise be treated as a duplicate payment and refunded.
        settled = (
            EscrowStatus.HELD, EscrowStatus.RELEASED, EscrowStatus.PAYOUT_PENDING, EscrowStatus.DUPLICATE,
            EscrowStatus.REFUNDED, EscrowStatus.PARTIALLY_REFUNDED,
        )
        pending = [e for e in escrows if e.status not in settled]
        if not pending:
            return  # already processed

        # Same amount guard as verify_and_apply: never mark orders paid for a different amount
        # than they total. `requested_amount` is the amount we asked for (the charged `amount`
        # can be higher when Paystack's fee is passed on to the customer).
        data = raw_data.get("data") if isinstance(raw_data.get("data"), dict) else raw_data
        paid_for = data.get("requested_amount") or data.get("amount")
        expected = sum(e.amount_kobo for e in escrows)
        if isinstance(paid_for, int) and paid_for != expected:
            logger.warning(
                "charge.success amount mismatch for %s: expected %s, got %s",
                provider_ref, expected, paid_for,
            )
            return

        for escrow in pending:
            await self._settle_escrow(escrow, provider_ref, raw_data)

    async def _settle_escrow(self, escrow: EscrowTransaction, provider_ref: str, raw_data: dict) -> None:
        order = await self._get_order(str(escrow.order_id))
        if order.status != OrderStatus.PENDING:
            # The order is already paid (the customer opened two checkouts) or was cancelled before
            # this payment landed. Nothing can be done with the money except give it back, and
            # answering the webhook with an error would only make Paystack retry for days.
            escrow.status = EscrowStatus.DUPLICATE
            escrow.provider_metadata = {
                **(escrow.provider_metadata or {}), **raw_data, "duplicate_of_order_status": order.status,
            }
            await self.db.flush()
            logger.warning("Duplicate/late payment %s for order %s (%s): refund queued", provider_ref, order.id, order.status)
            try:
                from workers.tasks.escrow import refund_duplicate_payment

                refund_duplicate_payment.apply_async(args=[str(escrow.id)], countdown=5)
            except Exception:  # noqa: BLE001 - the DUPLICATE row is saved, so it can be refunded later
                logger.exception("Could not queue the duplicate-payment refund for %s", escrow.id)
            return

        escrow.status = EscrowStatus.HELD
        escrow.provider_metadata = {**(escrow.provider_metadata or {}), **raw_data}

        order_svc = OrderService(self.db)
        await order_svc.transition(
            order_id=str(escrow.order_id),
            to_state=OrderStatus.PAID,
            actor_id=None,
            actor_role="system",
            metadata={"provider": "paystack", "provider_ref": provider_ref},
        )

    async def refund_duplicate(self, escrow_id: str) -> bool:
        """Give back a payment that turned out to be a duplicate or late. Idempotent: only a
        DUPLICATE escrow is refunded, once. Returns True if the refund was recorded now."""
        import uuid as _uuid

        escrow = (await self.db.execute(
            select(EscrowTransaction).where(EscrowTransaction.id == _uuid.UUID(escrow_id)).with_for_update()
        )).scalar_one_or_none()
        if not escrow or escrow.status != EscrowStatus.DUPLICATE:
            return False
        reason = "duplicate or late payment"
        refund_ref = await self.send_refund(escrow, escrow.amount_kobo, reason)
        escrow.status = EscrowStatus.REFUNDED
        escrow.refunded_amount_kobo = escrow.amount_kobo
        escrow.provider_metadata = {
            **(escrow.provider_metadata or {}), "refund_ref": refund_ref,
            "refund_amount_kobo": escrow.amount_kobo, "refund_reason": reason,
        }
        return True

    async def send_refund(
        self, escrow: EscrowTransaction, amount_kobo: int, reason: str, requested_by: str | None = None
    ) -> str:
        """The only way money goes back to a customer. Once-only; see refunds.py."""
        return await send_refund(
            self.db, escrow, amount_kobo, get_provider(escrow.provider),
            reason=reason, requested_by=requested_by,
        )

    async def verify_and_apply(self, reference: str, customer_id: str | None = None) -> dict:
        """
        Ask Paystack directly whether a reference was paid, and apply the same transition the
        webhook would.

        This exists because `PENDING -> PAID` previously had exactly one path: the webhook. That
        made the mobile checkout fragile (the app had no way to know payment succeeded when it
        came back from the browser) and made local development impossible without a public
        tunnel. The webhook remains the source of truth and the retry safety net; this is the
        client-driven confirmation that runs the moment the user returns.

        Idempotent: it delegates to `handle_charge_success`, which no-ops once escrow is HELD.
        """
        escrows = await self._get_escrows_by_ref("paystack", reference)
        if not escrows:
            raise NotFoundException("Unknown payment reference")

        orders = [await self._get_order(str(e.order_id)) for e in escrows]
        order_ids = [str(o.id) for o in orders]

        # A customer may only verify their own orders. Called without a customer_id (server-side)
        # the check is skipped.
        if customer_id is not None and any(str(o.customer_id) != customer_id for o in orders):
            raise ForbiddenException("Access denied")

        # Already applied — report the settled state without calling Paystack again.
        if all(e.status in (EscrowStatus.HELD, EscrowStatus.RELEASED) for e in escrows):
            return {"paid": True, "status": orders[0].status, "order_id": order_ids[0], "order_ids": order_ids}

        provider = get_provider("paystack")
        result = await provider.verify_payment(reference)

        if not result.paid:
            return {"paid": False, "status": orders[0].status, "order_id": order_ids[0], "order_ids": order_ids}

        # Guard against a mismatched amount before crediting the orders. Paystack returns the
        # amount actually charged; if it does not match what we recorded, something is wrong and
        # a human should look rather than the orders silently becoming PAID.
        if result.amount_kobo != sum(e.amount_kobo for e in escrows):
            raise AppError(
                409,
                "AMOUNT_MISMATCH",
                "Paid amount does not match the order total. Contact support.",
            )

        await self.handle_charge_success(reference, result.raw_data)
        refreshed = [await self._get_order(i) for i in order_ids]
        return {"paid": True, "status": refreshed[0].status, "order_id": order_ids[0], "order_ids": order_ids}

    async def get_escrow_for_order(
        self, order_id: str, requesting_user_id: str, requesting_role: str
    ) -> EscrowTransaction:
        order = await self._get_order(order_id)

        # The escrow holds what the customer paid and the provider reference: only that customer
        # and AVDAN staff may read it (vendors, riders and hub agents must not).
        if can(requesting_role, "orders:view"):
            pass
        elif requesting_role == "customer" and str(order.customer_id) == requesting_user_id:
            pass
        else:
            raise ForbiddenException("Access denied")

        escrow = await self._get_escrow_for_order(order_id)
        if not escrow:
            raise NotFoundException("No escrow record found for this order")
        return escrow

    async def release_escrow(self, order_id: str) -> None:
        """
        Release an order's escrow into the vendor's wallet. Idempotent.

        No money leaves AVDAN here: the vendor's earnings (product total minus platform
        commission) are credited to their wallet's Available balance, and the order completes.
        The vendor then requests a withdrawal and an admin approves an amount — that, and only
        that, triggers a bank transfer (see WalletService.approve). The rider's delivery fee is
        credited separately when the parcel is delivered.
        """
        escrow = await self._get_escrow_for_order(order_id, lock=True)
        if not escrow:
            raise NotFoundException("No escrow found for order")

        # PAYOUT_PENDING only exists on rows created before wallets, when release meant an
        # immediate Paystack transfer — treat it as already released.
        if escrow.status in (EscrowStatus.RELEASED, EscrowStatus.PAYOUT_PENDING):
            return

        if escrow.status != EscrowStatus.HELD:
            raise AppError(400, "INVALID_STATE", "Escrow must be HELD to release")
        # A refund whose database commit was lost leaves the escrow reading HELD.
        await assert_not_refunded(self.db, escrow, lambda: get_provider(escrow.provider))

        order = await self._get_order(order_id)

        from services.wallet.service import WalletService

        wallet = WalletService(self.db)
        credited = await wallet.credit_vendor_for_order(order)
        # The rider is paid here too, in the same release as the vendor (idempotent).
        await wallet.credit_rider_for_order(order)
        escrow.provider_metadata = {
            **(escrow.provider_metadata or {}),
            "vendor_amount_kobo": credited,
            "commission_kobo": order.total_kobo - credited,
        }
        escrow.status = EscrowStatus.RELEASED

        order_svc = OrderService(self.db)
        await order_svc.transition(
            order_id=order_id,
            to_state=OrderStatus.PAYMENT_RELEASED,
            actor_id=None,
            actor_role="system",
        )
        await order_svc.transition(
            order_id=order_id,
            to_state=OrderStatus.COMPLETED,
            actor_id=None,
            actor_role="system",
        )

    async def handle_transfer_webhook(self, event_type: str, reference: str) -> None:
        """Paystack's verdict on a transfer. The only transfers AVDAN creates are admin-approved
        wallet withdrawals (`wd-{request_id}`); anything else is ignored."""
        from services.wallet.service import WalletService

        await WalletService(self.db).handle_transfer_webhook(event_type, reference)

    async def process_refund(
        self, order_id: str, amount_kobo: int, admin_id: str | None, reason: str
    ) -> EscrowTransaction:
        """`admin_id` is None when the system refunds on its own (e.g. a vendor rejected the order):
        the audit log needs a real user as actor, so no entry is written for those."""
        escrow = await self._get_escrow_for_order(order_id, lock=True)
        if not escrow:
            raise NotFoundException("No escrow found for order")

        if escrow.status not in (EscrowStatus.HELD, EscrowStatus.INITIATED):
            raise AppError(400, "INVALID_STATE", "Escrow is not in a refundable state")

        if amount_kobo > escrow.amount_kobo:
            raise ValidationException("Refund amount cannot exceed original payment amount")

        # Every database write is flushed BEFORE the money moves: if any is refused, nothing has
        # been refunded. If the provider call fails, the whole request rolls back. If the commit
        # fails after Paystack accepted, calling this again records that refund without sending
        # another (refunds.py). The state
        # machine only lets the system perform this transition (the route checked the admin).
        order_svc = OrderService(self.db)
        await order_svc.transition(
            order_id=order_id,
            to_state=OrderStatus.REFUND_INITIATED,
            actor_id=admin_id,
            actor_role="system",
            metadata={"reason": reason, "refund_amount_kobo": amount_kobo},
        )
        escrow.status = (
            EscrowStatus.REFUNDED if amount_kobo == escrow.amount_kobo else EscrowStatus.PARTIALLY_REFUNDED
        )
        escrow.refunded_amount_kobo = amount_kobo
        escrow.provider_metadata = {
            **(escrow.provider_metadata or {}),
            "refund_amount_kobo": amount_kobo,
            "refund_reason": reason,
        }
        await self.db.flush()

        refund_ref = await self.send_refund(escrow, amount_kobo, reason, admin_id)
        escrow.provider_metadata = {**escrow.provider_metadata, "refund_ref": refund_ref}

        if admin_id:
            from services.analytics.audit import record_audit

            record_audit(
                self.db, admin_id, "payment.refund", "order", order_id, None,
                {"amount_kobo": amount_kobo, "reason": reason, "refund_ref": refund_ref},
                reason=reason, amount_kobo=amount_kobo, reference=str(refund_ref) if refund_ref else None,
            )
        return escrow

    async def refunded_kobo(self, order_id: uuid.UUID) -> int | None:
        """What has been sent back to the customer for this order, or None if nothing has.
        Refunds made before the column existed only recorded the amount in the metadata."""
        escrows = (await self.db.execute(
            select(EscrowTransaction).where(EscrowTransaction.order_id == order_id)
        )).scalars().all()
        total = sum(
            e.refunded_amount_kobo
            if e.refunded_amount_kobo is not None
            else int((e.provider_metadata or {}).get("refund_amount_kobo") or 0)
            for e in escrows
        )
        return total or None

    # ── Private helpers ───────────────────────────────────────────────────────

    async def _get_order(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order).where(Order.id == uuid.UUID(order_id))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        return order

    async def _get_escrow_for_order(self, order_id: str, *, lock: bool = False) -> EscrowTransaction | None:
        """The escrow that matters for an order. A customer may start payment more than once
        ("proceed to payment again"), which leaves several INITIATED rows; prefer a paid/settled
        one, otherwise the newest attempt. (A plain `scalar_one_or_none` raised on >1 row.)"""
        paid_first = case(
            (EscrowTransaction.status.in_([
                EscrowStatus.HELD, EscrowStatus.RELEASED, EscrowStatus.PAYOUT_PENDING,
                EscrowStatus.REFUNDED, EscrowStatus.PARTIALLY_REFUNDED,
            ]), 0),
            else_=1,
        )
        query = (
            select(EscrowTransaction)
            .where(EscrowTransaction.order_id == uuid.UUID(order_id))
            .order_by(paid_first, EscrowTransaction.created_at.desc())
            .limit(1)
        )
        if lock:  # money is about to move: serialise, and read the row as it is now
            query = query.with_for_update().execution_options(populate_existing=True)
        result = await self.db.execute(query)
        return result.scalar_one_or_none()

    async def confirm_unpaid_before_cancel(self, order_id: str) -> None:
        """Called before cancelling a PENDING order. If the customer actually paid and the
        webhook/verify hasn't landed yet, apply the payment instead of cancelling money away.
        Raises when payment was received, or when Paystack can't be asked (never guess)."""
        rows = (await self.db.execute(
            select(EscrowTransaction).where(
                EscrowTransaction.order_id == uuid.UUID(order_id),
                EscrowTransaction.status == EscrowStatus.INITIATED,
            )
        )).scalars().all()
        for escrow in rows:
            try:
                outcome = await self.verify_and_apply(escrow.provider_ref)
            except AppError:
                raise
            except Exception as exc:  # provider/network failure
                logger.warning("cancel: could not verify %s: %s", escrow.provider_ref, exc)
                raise AppError(
                    503, "PAYMENT_CHECK_FAILED",
                    "We couldn't confirm your payment status just now. Please try again in a moment.",
                ) from exc
            if outcome.get("paid"):
                raise AppError(
                    409, "ALREADY_PAID",
                    "Your payment has just been received, so this order can no longer be cancelled here.",
                )

    async def _get_escrows_by_ref(
        self, provider: str, provider_ref: str
    ) -> list[EscrowTransaction]:
        result = await self.db.execute(
            select(EscrowTransaction).where(
                EscrowTransaction.provider == provider,
                EscrowTransaction.provider_ref == provider_ref,
            ).order_by(EscrowTransaction.created_at)
        )
        return list(result.scalars().all())

    async def _get_escrow_by_ref(
        self, provider: str, provider_ref: str
    ) -> EscrowTransaction | None:
        result = await self.db.execute(
            select(EscrowTransaction).where(
                EscrowTransaction.provider == provider,
                EscrowTransaction.provider_ref == provider_ref,
            )
        )
        return result.scalar_one_or_none()
