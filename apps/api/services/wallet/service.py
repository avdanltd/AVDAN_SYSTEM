"""Wallet service — the single place money balances and payout requests are computed.

Earnings are credited to a ledger (WalletEntry) when work is done; nothing is ever sent to a bank
until a vendor/rider requests a withdrawal and an admin approves an amount. See
WALLET_PAYOUTS.md (repo root) for the money states and how each is derived.
"""
from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import AppError, NotFoundException
from services.orders.models import Order
from services.orders.state_machine import OrderStatus
from services.wallet.models import (
    PayoutEventType,
    PayoutRequest,
    PayoutRequestEvent,
    PayoutStatus,
    WalletEntry,
    WalletEntryKind,
    WalletOwner,
)

logger = logging.getLogger(__name__)

# Paystack transfer statuses that mean the money will never reach the bank.
_TRANSFER_DEAD_STATUSES = {"failed", "reversed", "abandoned", "rejected", "blocked"}
_PIN_MAX_ATTEMPTS = 5
_PIN_LOCK_MINUTES = 15

# Order states that count as "ongoing" money — paid for, but the goods have not been delivered yet.
_ONGOING_STATES = [
    OrderStatus.PAID,
    OrderStatus.VENDOR_ACCEPTED,
    OrderStatus.PREPARING,
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.PICKED_UP,
    OrderStatus.IN_TRANSIT_TO_HUB,
    OrderStatus.ARRIVED_AT_HUB,
    OrderStatus.AT_HUB,
    OrderStatus.QA_IN_PROGRESS,
    OrderStatus.QA_PASSED,
    OrderStatus.QA_FAILED,
    OrderStatus.VENDOR_REMEDIATION,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.RESCHEDULED,
    OrderStatus.FAILED_DELIVERY,
    OrderStatus.RETURNED,
]
# Rider's pay is earned the moment the parcel is delivered; the vendor's waits out the dispute window.
_VENDOR_CLEARING_STATES = [OrderStatus.DELIVERED, OrderStatus.PAYMENT_RELEASE_PENDING]


def _iso(dt: datetime | None) -> str | None:
    return dt.isoformat() if dt else None


class WalletService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── Owner resolution ──────────────────────────────────────────────────────

    async def _get_owner(self, owner_type: str, user_id: str, *, lock: bool = False) -> object:
        if owner_type == WalletOwner.VENDOR:
            from services.vendor.models import Vendor as Model
        else:
            from services.dispatch.models import Rider as Model  # type: ignore[assignment]
        query = select(Model).where(Model.user_id == uuid.UUID(user_id))
        if lock:
            query = query.with_for_update()  # serialises concurrent withdrawals for one owner
        owner = (await self.db.execute(query)).scalar_one_or_none()
        if not owner:
            raise NotFoundException(f"{owner_type.capitalize()} profile not found")
        return owner

    async def _get_owner_by_id(self, owner_type: str, owner_id: uuid.UUID, *, lock: bool = False) -> object:
        if owner_type == WalletOwner.VENDOR:
            from services.vendor.models import Vendor as Model
        else:
            from services.dispatch.models import Rider as Model  # type: ignore[assignment]
        query = select(Model).where(Model.id == owner_id)
        if lock:
            query = query.with_for_update()
        owner = (await self.db.execute(query)).scalar_one_or_none()
        if not owner:
            raise NotFoundException(f"{owner_type.capitalize()} not found")
        return owner

    # ── Crediting (called from the order lifecycle — never by clients) ───────

    async def _credit(
        self,
        owner_type: str,
        owner_id: uuid.UUID,
        order_id: uuid.UUID,
        amount_kobo: int,
        metadata: dict,
    ) -> bool:
        """Idempotent: a second credit for the same order and owner is a no-op. Returns whether
        a new entry was written."""
        if amount_kobo <= 0:
            return False
        exists = (await self.db.execute(
            select(WalletEntry.id).where(
                WalletEntry.owner_type == owner_type,
                WalletEntry.owner_id == owner_id,
                WalletEntry.order_id == order_id,
                WalletEntry.kind == WalletEntryKind.ORDER_CREDIT,
            )
        )).first()
        if exists:
            return False
        self.db.add(WalletEntry(
            owner_type=owner_type,
            owner_id=owner_id,
            kind=WalletEntryKind.ORDER_CREDIT,
            amount_kobo=amount_kobo,
            order_id=order_id,
            entry_metadata=metadata,
        ))
        await self.db.flush()
        return True

    async def credit_vendor_for_order(
        self, order: Order, *, amount_kobo: int | None = None, reason: str = "order_released"
    ) -> int:
        """Credit the vendor's Available balance with the product total minus platform commission
        (the delivery fee is the rider's, never the vendor's). `amount_kobo` overrides the amount
        for an admin-decided dispute split, where no commission is taken. Returns the amount."""
        from services.analytics.service import AnalyticsService

        if amount_kobo is None and order.vendor_total_kobo is not None:
            # Marked-up pricing: the vendor is paid their own price; the markup the customer paid
            # on top is the platform's gain, so no further commission is taken.
            net = order.vendor_total_kobo
            meta = {"reason": reason, "gross_kobo": order.total_kobo,
                    "commission_kobo": order.total_kobo - net, "pricing": "markup"}
        elif amount_kobo is None:
            config = await AnalyticsService(self.db).get_config()
            commission = int(order.total_kobo * config["commission_rate_percent"] / 100)
            net = order.total_kobo - commission
            meta = {"reason": reason, "gross_kobo": order.total_kobo, "commission_kobo": commission,
                    "commission_rate_percent": config["commission_rate_percent"]}
        else:
            net = amount_kobo
            meta = {"reason": reason, "gross_kobo": order.total_kobo, "commission_kobo": 0}
        await self._credit(WalletOwner.VENDOR, order.vendor_id, order.id, net, meta)
        return net

    async def credit_rider_for_order(self, order: Order) -> int:
        """Credit the rider's Available balance with their share of the delivery fee (the fee less
        AVDAN's delivery commission; orders from before the commission pay it in full). Called
        when the order is released (after the same hold as the vendor's money), or when an admin
        resolves a dispute."""
        if not order.rider_id or order.delivery_fee_kobo <= 0:
            return 0
        rider_fee = order.delivery_fee_kobo if order.rider_fee_kobo is None else order.rider_fee_kobo
        await self._credit(
            WalletOwner.RIDER, order.rider_id, order.id, rider_fee,
            {"reason": "delivered", "delivery_quote": order.delivery_quote,
             "delivery_fee_kobo": order.delivery_fee_kobo,
             "platform_delivery_cut_kobo": order.delivery_fee_kobo - rider_fee},
        )
        return rider_fee

    # ── Balances ──────────────────────────────────────────────────────────────

    @staticmethod
    def _not_yet_credited(owner_type: str, owner_id: uuid.UUID):  # type: ignore[no-untyped-def]
        """Orders whose money has not reached this owner's wallet yet. A rider is credited when the
        order is released; riders delivered before that rule changed were credited at delivery, and
        must not also show as "delivered, clearing"."""
        return ~select(WalletEntry.id).where(
            WalletEntry.owner_type == owner_type, WalletEntry.owner_id == owner_id,
            WalletEntry.order_id == Order.id, WalletEntry.kind == WalletEntryKind.ORDER_CREDIT,
        ).exists()

    async def _sum_orders(
        self, owner_type: str, owner_id: uuid.UUID, states: list[str], *, uncredited: bool = False
    ) -> list[Order]:
        column = Order.vendor_id if owner_type == WalletOwner.VENDOR else Order.rider_id
        conds = [column == owner_id, Order.status.in_(states)]
        if uncredited:
            conds.append(self._not_yet_credited(owner_type, owner_id))
        result = await self.db.execute(select(Order).where(*conds))
        return list(result.scalars().all())

    async def _period_summary(
        self, owner_type: str, owner_id: uuid.UUID, rate: float, date_from: datetime | None, date_to: datetime | None
    ) -> dict:
        """The summary cards restricted to a date range. Orders are placed in the range (ongoing)
        or last changed in it (delivered/clearing); wallet money and withdrawals by their own dates."""
        column = Order.vendor_id if owner_type == WalletOwner.VENDOR else Order.rider_id

        def window(col) -> list:
            out = []
            if date_from:
                out.append(col >= date_from)
            if date_to:
                out.append(col <= date_to)
            return out

        def amount(o: Order) -> int:
            if owner_type == WalletOwner.VENDOR:
                return o.vendor_total_kobo if o.vendor_total_kobo is not None else o.total_kobo - int(o.total_kobo * rate / 100)
            return o.delivery_fee_kobo if o.rider_fee_kobo is None else o.rider_fee_kobo

        async def orders(states: list[str], col, *, uncredited: bool = False) -> int:
            conds = [column == owner_id, Order.status.in_(states), *window(col)]
            if uncredited:
                conds.append(self._not_yet_credited(owner_type, owner_id))
            rows = (await self.db.execute(select(Order).where(*conds))).scalars().all()
            return sum(amount(o) for o in rows)

        ongoing = await orders(_ONGOING_STATES, Order.created_at)
        if owner_type == WalletOwner.VENDOR:
            clearing = await orders([*_VENDOR_CLEARING_STATES, OrderStatus.DISPUTED], Order.updated_at)
        else:
            clearing = await orders(_VENDOR_CLEARING_STATES, Order.updated_at, uncredited=True)

        available = int((await self.db.execute(
            select(func.coalesce(func.sum(WalletEntry.amount_kobo), 0)).where(
                WalletEntry.owner_type == owner_type, WalletEntry.owner_id == owner_id,
                *window(WalletEntry.created_at),
            )
        )).scalar_one())

        reqs = (await self.db.execute(
            select(PayoutRequest).where(
                PayoutRequest.owner_type == owner_type, PayoutRequest.owner_id == owner_id,
                PayoutRequest.status.in_([PayoutStatus.REQUESTED, PayoutStatus.PROCESSING]),
                *window(PayoutRequest.created_at),
            )
        )).scalars().all()
        requested = sum(
            r.requested_kobo if r.status == PayoutStatus.REQUESTED else (r.approved_kobo or 0) for r in reqs
        )
        paid_rows = (await self.db.execute(
            select(PayoutRequest).where(
                PayoutRequest.owner_type == owner_type, PayoutRequest.owner_id == owner_id,
                PayoutRequest.status == PayoutStatus.PAID,
                *window(func.coalesce(PayoutRequest.paid_at, PayoutRequest.decided_at, PayoutRequest.created_at)),
            )
        )).scalars().all()
        return {
            "ongoing_kobo": ongoing, "clearing_kobo": clearing, "available_kobo": available,
            "requested_kobo": requested, "paid_out_kobo": sum((r.approved_kobo or 0) for r in paid_rows),
        }

    async def get_summary(
        self, owner_type: str, owner_id: uuid.UUID, *, has_account: bool,
        date_from: datetime | None = None, date_to: datetime | None = None,
    ) -> dict:
        from services.analytics.service import AnalyticsService

        config = await AnalyticsService(self.db).get_config()
        rate = config["commission_rate_percent"]

        def vendor_net(o: Order) -> int:
            if o.vendor_total_kobo is not None:
                return o.vendor_total_kobo
            return o.total_kobo - int(o.total_kobo * rate / 100)

        def amount(o: Order) -> int:
            return vendor_net(o) if owner_type == WalletOwner.VENDOR else (
                o.delivery_fee_kobo if o.rider_fee_kobo is None else o.rider_fee_kobo
            )

        ongoing = sum(amount(o) for o in await self._sum_orders(owner_type, owner_id, _ONGOING_STATES))
        if owner_type == WalletOwner.VENDOR:
            clearing = sum(amount(o) for o in await self._sum_orders(owner_type, owner_id, _VENDOR_CLEARING_STATES))
            on_hold = sum(amount(o) for o in await self._sum_orders(owner_type, owner_id, [OrderStatus.DISPUTED]))
        else:
            # A rider waits out the same hold as a vendor: paid once the order is released, so the
            # money is safely with AVDAN (Paystack settles to us on its own schedule) first.
            clearing = sum(
                amount(o) for o in await self._sum_orders(
                    owner_type, owner_id, _VENDOR_CLEARING_STATES, uncredited=True)
            )
            on_hold = 0

        available = int((await self.db.execute(
            select(func.coalesce(func.sum(WalletEntry.amount_kobo), 0)).where(
                WalletEntry.owner_type == owner_type, WalletEntry.owner_id == owner_id
            )
        )).scalar_one())
        lifetime = int((await self.db.execute(
            select(func.coalesce(func.sum(WalletEntry.amount_kobo), 0)).where(
                WalletEntry.owner_type == owner_type,
                WalletEntry.owner_id == owner_id,
                WalletEntry.kind == WalletEntryKind.ORDER_CREDIT,
            )
        )).scalar_one())

        requests = (await self.db.execute(
            select(PayoutRequest).where(
                PayoutRequest.owner_type == owner_type,
                PayoutRequest.owner_id == owner_id,
                PayoutRequest.status.in_([PayoutStatus.REQUESTED, PayoutStatus.PROCESSING, PayoutStatus.PAID]),
            )
        )).scalars().all()
        requested = sum(
            r.requested_kobo if r.status == PayoutStatus.REQUESTED else (r.approved_kobo or 0)
            for r in requests if r.status in (PayoutStatus.REQUESTED, PayoutStatus.PROCESSING)
        )
        paid = sum((r.approved_kobo or 0) for r in requests if r.status == PayoutStatus.PAID)

        return {
            "ongoing_kobo": ongoing,
            "clearing_kobo": clearing,
            "on_hold_kobo": on_hold,
            "available_kobo": available,
            "requested_kobo": requested,
            "paid_out_kobo": paid,
            "lifetime_earned_kobo": lifetime,
            "min_withdrawal_kobo": int(config["min_withdrawal_kobo"]),
            "has_payout_account": has_account,
            "period": (
                await self._period_summary(owner_type, owner_id, rate, date_from, date_to)
                if (date_from or date_to) else None
            ),
        }

    async def my_summary(
        self, owner_type: str, user_id: str, date_from: datetime | None = None, date_to: datetime | None = None
    ) -> dict:
        owner = await self._get_owner(owner_type, user_id)
        return await self.get_summary(
            owner_type, owner.id, has_account=bool(owner.paystack_recipient_code),  # type: ignore[attr-defined]
            date_from=date_from, date_to=date_to,
        )

    async def list_entries(
        self, owner_type: str, user_id: str, page: int, page_size: int,
        date_from: datetime | None = None, date_to: datetime | None = None,
    ) -> tuple[list[WalletEntry], int]:
        owner = await self._get_owner(owner_type, user_id)
        where = [WalletEntry.owner_type == owner_type, WalletEntry.owner_id == owner.id]  # type: ignore[attr-defined]
        if date_from:
            where.append(WalletEntry.created_at >= date_from)
        if date_to:
            where.append(WalletEntry.created_at <= date_to)
        total = (await self.db.execute(select(func.count()).select_from(WalletEntry).where(*where))).scalar_one()
        rows = (await self.db.execute(
            select(WalletEntry).where(*where)
            .order_by(WalletEntry.created_at.desc())
            .offset((page - 1) * page_size).limit(page_size)
        )).scalars().all()
        return list(rows), total

    # ── Withdrawal requests (vendor / rider side) ─────────────────────────────

    def _destination(self, owner: object) -> dict:
        number = owner.payout_account_number or ""  # type: ignore[attr-defined]
        return {
            "bank_name": owner.payout_bank_name,  # type: ignore[attr-defined]
            "account_name": owner.payout_account_name,  # type: ignore[attr-defined]
            "account_number_masked": f"••••{number[-4:]}" if number else None,
        }

    def _event(
        self, request_id: uuid.UUID, event: str, actor_id: uuid.UUID | None, actor_role: str,
        amount_kobo: int | None = None, note: str | None = None,
    ) -> None:
        self.db.add(PayoutRequestEvent(
            payout_request_id=request_id, event=event, actor_id=actor_id,
            actor_role=actor_role, amount_kobo=amount_kobo, note=note,
        ))

    async def _assert_payout_account_settled(self, user_id: str) -> None:
        """No withdrawal within 24 hours of REPLACING the payout account (setting it the first time
        is fine). Someone who took over a session could otherwise swap the account and cash out at
        once; the real owner is emailed when it changes and has a day to react."""
        from datetime import UTC, datetime, timedelta

        from services.analytics.models import AuditLog

        changed = (await self.db.execute(
            select(func.max(AuditLog.created_at)).where(
                AuditLog.actor_id == uuid.UUID(user_id), AuditLog.action == "payout.account_change"
            )
        )).scalar_one_or_none()
        if changed and datetime.now(UTC) - changed < timedelta(hours=24):
            raise AppError(
                422, "PAYOUT_ACCOUNT_RECENTLY_CHANGED",
                "Your payout account was changed less than 24 hours ago. For your security, withdrawals resume 24 hours after a change.",
            )

    async def request_withdrawal(self, owner_type: str, user_id: str, amount_kobo: int) -> PayoutRequest:
        owner = await self._get_owner(owner_type, user_id, lock=True)
        if not owner.paystack_recipient_code:  # type: ignore[attr-defined]
            raise AppError(422, "PAYOUT_ACCOUNT_NOT_SET", "Add a payout bank account before requesting a withdrawal")

        await self._assert_payout_account_settled(user_id)

        summary = await self.get_summary(owner_type, owner.id, has_account=True)  # type: ignore[attr-defined]
        if amount_kobo < summary["min_withdrawal_kobo"]:
            raise AppError(
                422, "BELOW_MINIMUM_WITHDRAWAL",
                f"Minimum withdrawal is ₦{summary['min_withdrawal_kobo'] / 100:,.2f}",
            )
        if amount_kobo > summary["available_kobo"]:
            raise AppError(422, "INSUFFICIENT_AVAILABLE_BALANCE", "Amount exceeds your available balance")

        request = PayoutRequest(
            owner_type=owner_type,
            owner_id=owner.id,  # type: ignore[attr-defined]
            requested_by=uuid.UUID(user_id),
            requested_kobo=amount_kobo,
            status=PayoutStatus.REQUESTED,
            destination=self._destination(owner),
            recipient_code=owner.paystack_recipient_code,  # type: ignore[attr-defined]
        )
        self.db.add(request)
        await self.db.flush()
        self.db.add(WalletEntry(
            owner_type=owner_type, owner_id=owner.id, kind=WalletEntryKind.WITHDRAWAL_HOLD,  # type: ignore[attr-defined]
            amount_kobo=-amount_kobo, payout_request_id=request.id,
        ))
        self._event(request.id, PayoutEventType.REQUESTED, uuid.UUID(user_id), owner_type, amount_kobo)
        await self.db.flush()
        return request

    async def list_my_requests(
        self, owner_type: str, user_id: str, page: int, page_size: int,
        date_from: datetime | None = None, date_to: datetime | None = None,
    ) -> tuple[list[PayoutRequest], int]:
        owner = await self._get_owner(owner_type, user_id)
        where = [PayoutRequest.owner_type == owner_type, PayoutRequest.owner_id == owner.id]  # type: ignore[attr-defined]
        if date_from:
            where.append(PayoutRequest.created_at >= date_from)
        if date_to:
            where.append(PayoutRequest.created_at <= date_to)
        total = (await self.db.execute(select(func.count()).select_from(PayoutRequest).where(*where))).scalar_one()
        rows = (await self.db.execute(
            select(PayoutRequest).where(*where)
            .order_by(PayoutRequest.created_at.desc())
            .offset((page - 1) * page_size).limit(page_size)
        )).scalars().all()
        return list(rows), total

    # ── Admin side ────────────────────────────────────────────────────────────

    async def admin_list_requests(
        self, status: str | None, owner_type: str | None, page: int, page_size: int
    ) -> tuple[list[PayoutRequest], int, int, int]:
        where = []
        if status:
            where.append(PayoutRequest.status == status)
        if owner_type:
            where.append(PayoutRequest.owner_type == owner_type)
        total = (await self.db.execute(select(func.count()).select_from(PayoutRequest).where(*where))).scalar_one()
        rows = (await self.db.execute(
            select(PayoutRequest).where(*where)
            .order_by(PayoutRequest.created_at.desc())
            .offset((page - 1) * page_size).limit(page_size)
        )).scalars().all()
        pending = (await self.db.execute(
            select(func.count(), func.coalesce(func.sum(PayoutRequest.requested_kobo), 0))
            .where(PayoutRequest.status == PayoutStatus.REQUESTED)
        )).one()
        return list(rows), total, int(pending[0]), int(pending[1])

    async def owner_names(self, requests: list[PayoutRequest]) -> dict[uuid.UUID, str]:
        from services.auth.models import User
        from services.dispatch.models import Rider
        from services.vendor.models import Vendor

        names: dict[uuid.UUID, str] = {}
        vendor_ids = [r.owner_id for r in requests if r.owner_type == WalletOwner.VENDOR]
        rider_ids = [r.owner_id for r in requests if r.owner_type == WalletOwner.RIDER]
        if vendor_ids:
            for vid, name in (await self.db.execute(select(Vendor.id, Vendor.name).where(Vendor.id.in_(vendor_ids)))).all():
                names[vid] = name
        if rider_ids:
            for rid, name in (await self.db.execute(
                select(Rider.id, User.name).join(User, User.id == Rider.user_id).where(Rider.id.in_(rider_ids))
            )).all():
                names[rid] = name
        return names

    async def admin_get_request(self, request_id: str) -> tuple[PayoutRequest, list[PayoutRequestEvent], dict]:
        request = await self._get_request(request_id)
        events = list((await self.db.execute(
            select(PayoutRequestEvent)
            .where(PayoutRequestEvent.payout_request_id == request.id)
            .order_by(PayoutRequestEvent.created_at)
        )).scalars().all())
        owner = await self._get_owner_by_id(request.owner_type, request.owner_id)
        summary = await self.get_summary(
            request.owner_type, request.owner_id,
            has_account=bool(owner.paystack_recipient_code),  # type: ignore[attr-defined]
        )
        return request, events, summary

    async def _get_request(self, request_id: str, *, lock: bool = False) -> PayoutRequest:
        query = select(PayoutRequest).where(PayoutRequest.id == uuid.UUID(request_id))
        if lock:
            query = query.with_for_update()
        request = (await self.db.execute(query)).scalar_one_or_none()
        if not request:
            raise NotFoundException("Payout request not found")
        return request

    def _audit(self, admin_id: str, action: str, request: PayoutRequest, before: dict, after: dict) -> None:
        from services.analytics.audit import record_audit

        record_audit(
            self.db, admin_id, action, "payout_request", request.id, before, after,
            reason=after.get("note"),
            amount_kobo=after.get("approved_kobo") or request.requested_kobo,
        )

    async def _assert_destination_unchanged(self, request: PayoutRequest, owner: object) -> None:
        """The money must go to the account the admin sees on the request. Requests made before the
        recipient was stored are accepted only if the saved snapshot still matches and the account
        has not been replaced since."""
        from services.analytics.models import AuditLog

        if request.recipient_code:
            changed = request.recipient_code != owner.paystack_recipient_code  # type: ignore[attr-defined]
        else:
            changed = request.destination != self._destination(owner) or (await self.db.execute(
                select(AuditLog.id).where(
                    AuditLog.actor_id == request.requested_by,
                    AuditLog.action == "payout.account_change",
                    AuditLog.created_at >= request.created_at,
                ).limit(1)
            )).first() is not None
        if changed:
            raise AppError(
                409, "PAYOUT_DESTINATION_CHANGED",
                "The payout bank account has changed since this withdrawal was requested. Reject this "
                "request and ask them to request the withdrawal again.",
            )

    async def approve(self, request_id: str, admin_id: str, approved_kobo: int, note: str | None) -> PayoutRequest:
        """Approve an amount (≤ what was requested) and send it. The only code path that moves
        wallet money to a bank. If the transfer call itself fails nothing is committed, so the
        request stays REQUESTED and can be retried."""
        from services.payment.providers.registry import get_provider

        request = await self._get_request(request_id, lock=True)
        if request.status != PayoutStatus.REQUESTED:
            raise AppError(409, "PAYOUT_NOT_PENDING", f"This request is already {request.status.lower()}")
        if approved_kobo > request.requested_kobo:
            raise AppError(422, "APPROVED_EXCEEDS_REQUESTED", "Approved amount cannot exceed the requested amount")

        owner = await self._get_owner_by_id(request.owner_type, request.owner_id, lock=True)
        if not owner.paystack_recipient_code:  # type: ignore[attr-defined]
            raise AppError(422, "PAYOUT_ACCOUNT_NOT_SET", "Owner no longer has a payout bank account saved")
        await self._assert_destination_unchanged(request, owner)

        before = {"status": request.status, "requested_kobo": request.requested_kobo}
        request.approved_kobo = approved_kobo
        request.decided_by = uuid.UUID(admin_id)
        request.decided_at = datetime.now(UTC)
        request.decision_note = note
        request.transfer_ref = f"wd-{request.id}"

        remainder = request.requested_kobo - approved_kobo
        if remainder > 0:
            self.db.add(WalletEntry(
                owner_type=request.owner_type, owner_id=request.owner_id,
                kind=WalletEntryKind.WITHDRAWAL_RELEASE, amount_kobo=remainder,
                payout_request_id=request.id, entry_metadata={"reason": "approved_less_than_requested"},
            ))
        self._event(request.id, PayoutEventType.APPROVED, uuid.UUID(admin_id), "admin", approved_kobo, note)

        provider = get_provider("paystack")
        result = await provider.transfer_to_vendor(
            owner.paystack_recipient_code, approved_kobo, request.transfer_ref  # type: ignore[attr-defined]
        )
        if result.status == "otp":
            raise AppError(
                502, "TRANSFER_REQUIRES_OTP",
                "Paystack requested OTP confirmation — disable Transfer OTP in Paystack Settings > Preferences.",
            )
        if result.status == "success":
            request.status = PayoutStatus.PAID
            request.paid_at = datetime.now(UTC)
            self._event(request.id, PayoutEventType.TRANSFER_SUCCESS, None, "system", approved_kobo)
        elif result.status == "pending":
            request.status = PayoutStatus.PROCESSING
        else:
            raise AppError(502, "TRANSFER_FAILED", f"Transfer returned unexpected status '{result.status}'")

        self._audit(admin_id, "payout.approve", request, before,
                    {"status": request.status, "approved_kobo": approved_kobo, "note": note})
        await self.db.flush()
        return request

    async def reject(self, request_id: str, admin_id: str, note: str) -> PayoutRequest:
        request = await self._get_request(request_id, lock=True)
        if request.status != PayoutStatus.REQUESTED:
            raise AppError(409, "PAYOUT_NOT_PENDING", f"This request is already {request.status.lower()}")
        before = {"status": request.status, "requested_kobo": request.requested_kobo}
        request.status = PayoutStatus.REJECTED
        request.decided_by = uuid.UUID(admin_id)
        request.decided_at = datetime.now(UTC)
        request.decision_note = note
        self.db.add(WalletEntry(
            owner_type=request.owner_type, owner_id=request.owner_id,
            kind=WalletEntryKind.WITHDRAWAL_RELEASE, amount_kobo=request.requested_kobo,
            payout_request_id=request.id, entry_metadata={"reason": "rejected"},
        ))
        self._event(request.id, PayoutEventType.REJECTED, uuid.UUID(admin_id), "admin", request.requested_kobo, note)
        self._audit(admin_id, "payout.reject", request, before, {"status": request.status, "note": note})
        await self.db.flush()
        return request

    async def handle_transfer_webhook(self, event_type: str, reference: str) -> None:
        """Applies Paystack's eventual verdict on an approved withdrawal. `reference` is the
        `wd-{request_id}` string sent when the transfer was created."""
        if not reference.startswith("wd-"):
            return
        request = (await self.db.execute(
            select(PayoutRequest).where(PayoutRequest.transfer_ref == reference).with_for_update()
        )).scalar_one_or_none()
        await self._apply_transfer_outcome(request, event_type)

    async def _apply_transfer_outcome(self, request: PayoutRequest | None, event_type: str) -> bool:
        """Settle a PROCESSING payout from a transfer.* verdict, whether it arrived by webhook or
        was pulled from Paystack. Idempotent: anything not PROCESSING is left alone. Returns True
        when the request changed."""
        if not request or request.status != PayoutStatus.PROCESSING:
            return False  # unknown, or already settled — verdicts are delivered at-least-once

        if event_type == "transfer.success":
            request.status = PayoutStatus.PAID
            request.paid_at = datetime.now(UTC)
            self._event(request.id, PayoutEventType.TRANSFER_SUCCESS, None, "system", request.approved_kobo)
        else:  # transfer.failed, transfer.reversed — the money never reached the bank
            request.status = PayoutStatus.FAILED
            request.failure_reason = event_type
            self.db.add(WalletEntry(
                owner_type=request.owner_type, owner_id=request.owner_id,
                kind=WalletEntryKind.WITHDRAWAL_REVERSAL, amount_kobo=request.approved_kobo or 0,
                payout_request_id=request.id, entry_metadata={"reason": event_type},
            ))
            self._event(request.id, PayoutEventType.TRANSFER_FAILED, None, "system", request.approved_kobo, event_type)
        await self.db.flush()
        return True

    async def reconcile_request(self, request_id: str) -> PayoutRequest:
        """Ask Paystack for the real status of one in-flight payout and settle it. This is the
        safety net for a missed transfer.* webhook (they are at-least-once, never guaranteed)."""
        from services.payment.providers.registry import get_provider

        request = await self._get_request(request_id, lock=True)
        if request.status != PayoutStatus.PROCESSING or not request.transfer_ref:
            return request
        result = await get_provider("paystack").verify_transfer(request.transfer_ref)
        if result is None:
            return request  # Paystack has no such transfer (yet) — leave it for the next pass
        if result.status == "success":
            await self._apply_transfer_outcome(request, "transfer.success")
        elif result.status in _TRANSFER_DEAD_STATUSES:
            await self._apply_transfer_outcome(request, f"transfer.{result.status}")
        # pending / received / otp: still in flight
        return request

    async def reconcile_processing(self, older_than_seconds: int = 120) -> int:
        """Settle every payout stuck in PROCESSING past `older_than_seconds`. Returns how many
        changed. One failing request must not block the rest."""
        cutoff = datetime.now(UTC) - timedelta(seconds=older_than_seconds)
        ids = [str(i) for i in (await self.db.execute(
            select(PayoutRequest.id).where(
                PayoutRequest.status == PayoutStatus.PROCESSING, PayoutRequest.decided_at <= cutoff
            )
        )).scalars().all()]
        changed = 0
        for request_id in ids:
            try:
                before = (await self._get_request(request_id)).status
                request = await self.reconcile_request(request_id)
                changed += int(request.status != before)
            except AppError:
                logger.warning("payout reconcile failed for %s", request_id, exc_info=True)
        return changed

    # ── Admin payout PIN ─────────────────────────────────────────────────────

    async def payout_pin_is_set(self, admin_id: str) -> bool:
        from services.auth.models import User

        admin = await self.db.get(User, uuid.UUID(admin_id))
        return bool(admin and admin.payout_pin_hash)

    async def set_payout_pin(self, admin_id: str, pin: str, current_password: str) -> None:
        """Set or change the calling admin's payout PIN. The account password is required so a
        hijacked session cannot install a PIN of the attacker's choosing."""
        from core.security import hash_password, verify_password
        from services.analytics.models import AuditLog
        from services.auth.models import User

        admin = await self.db.get(User, uuid.UUID(admin_id))
        if not admin:
            raise NotFoundException("Admin not found")
        if not verify_password(current_password, admin.password_hash):
            raise AppError(403, "INVALID_PASSWORD", "Your account password is incorrect")
        admin.payout_pin_hash = hash_password(pin)
        admin.payout_pin_failed_attempts = 0
        admin.payout_pin_locked_until = None
        self.db.add(AuditLog(
            actor_id=uuid.UUID(admin_id), action="payout.pin_set", target_type="user",
            target_id=admin_id, before=None, after=None,
        ))
        await self.db.flush()

    async def verify_payout_pin(self, admin_id: str, pin: str) -> None:
        """Gate for approving money out. Locks the admin out for 15 minutes after 5 wrong tries.
        Failures are counted in their own transaction so the request's rollback cannot erase them."""
        from core.security import verify_password
        from services.auth.models import User

        admin = await self.db.get(User, uuid.UUID(admin_id))
        if not admin or not admin.payout_pin_hash:
            raise AppError(403, "PAYOUT_PIN_NOT_SET", "Set your payout PIN before approving payouts")
        now = datetime.now(UTC)
        if admin.payout_pin_locked_until and admin.payout_pin_locked_until > now:
            raise AppError(429, "PAYOUT_PIN_LOCKED", "Too many wrong PINs. Try again in a few minutes.")
        if verify_password(pin, admin.payout_pin_hash):
            if admin.payout_pin_failed_attempts:
                admin.payout_pin_failed_attempts = 0
                admin.payout_pin_locked_until = None
            return
        await self._record_pin_failure(admin_id)
        raise AppError(403, "INVALID_PAYOUT_PIN", "Incorrect payout PIN")

    @staticmethod
    async def _record_pin_failure(admin_id: str) -> None:
        from core.database import AsyncSessionLocal
        from services.analytics.models import AuditLog
        from services.auth.models import User

        async with AsyncSessionLocal() as session:
            async with session.begin():
                admin = (await session.execute(
                    select(User).where(User.id == uuid.UUID(admin_id)).with_for_update()
                )).scalar_one()
                admin.payout_pin_failed_attempts += 1
                if admin.payout_pin_failed_attempts >= _PIN_MAX_ATTEMPTS:
                    admin.payout_pin_locked_until = datetime.now(UTC) + timedelta(minutes=_PIN_LOCK_MINUTES)
                    admin.payout_pin_failed_attempts = 0
                session.add(AuditLog(
                    actor_id=admin.id, action="payout.pin_failed", target_type="user",
                    target_id=admin_id, before=None, after=None,
                ))

    async def admin_names(self, requests: list[PayoutRequest]) -> dict[uuid.UUID, str]:
        """Names of the admins who decided these requests. Admin portal only — never sent to owners."""
        ids = {r.decided_by for r in requests if r.decided_by}
        return await self.user_names(ids)

    async def user_names(self, ids: set[uuid.UUID]) -> dict[uuid.UUID, str]:
        from services.auth.models import User

        if not ids:
            return {}
        rows = (await self.db.execute(select(User.id, User.name, User.email).where(User.id.in_(ids)))).all()
        return {uid: (name or email or "Admin") for uid, name, email in rows}
