"""Dispute service — raise, review, and resolve order disputes."""
from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import AppError, ForbiddenException, NotFoundException, ValidationException
from services.dispute.models import Dispute
from services.dispute.schemas import RaiseDisputeRequest, ResolveDisputeRequest
from services.orders.models import Order
from services.orders.service import OrderService
from services.orders.state_machine import OrderStatus
from services.payment.models import EscrowStatus


class DisputeService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def raise_dispute(
        self, user_id: str, user_role: str, data: RaiseDisputeRequest
    ) -> Dispute:
        order = await self._get_order(data.order_id)

        # Only customer or vendor party to the order may raise a dispute
        from services.vendor.models import Vendor
        vendor_result = await self.db.execute(
            select(Vendor).where(Vendor.id == order.vendor_id)
        )
        vendor = vendor_result.scalar_one_or_none()
        vendor_user_id = str(vendor.user_id) if vendor else None

        is_customer = user_role == "customer" and str(order.customer_id) == user_id
        is_vendor = user_role == "vendor" and vendor_user_id == user_id
        if not (is_customer or is_vendor):
            raise ForbiddenException("Only the order customer or vendor may raise a dispute")

        if order.status != OrderStatus.DELIVERED:
            raise AppError(
                400, "INVALID_STATE",
                f"Disputes can only be raised on DELIVERED orders (current: {order.status})"
            )

        # Transition order to DISPUTED — this also freezes escrow naturally
        # (PAYMENT_RELEASE_PENDING auto-release only triggers on that status, not DISPUTED)
        order_svc = OrderService(self.db)
        await order_svc.transition(
            data.order_id, OrderStatus.DISPUTED, user_id, user_role,
            metadata={"reason": data.reason},
        )

        dispute = Dispute(
            order_id=uuid.UUID(data.order_id),
            raised_by=uuid.UUID(user_id),
            reason=data.reason,
            description=data.description,
            evidence_urls=data.evidence_urls,
            status="open",
        )
        self.db.add(dispute)
        await self.db.flush()
        return dispute

    async def list_own_disputes(
        self, user_id: str, page: int, page_size: int
    ) -> tuple[list[Dispute], int]:
        user_uuid = uuid.UUID(user_id)
        count_result = await self.db.execute(
            select(func.count()).select_from(Dispute).where(
                Dispute.raised_by == user_uuid
            )
        )
        total = count_result.scalar_one()
        offset = (page - 1) * page_size
        result = await self.db.execute(
            select(Dispute)
            .where(Dispute.raised_by == user_uuid)
            .order_by(Dispute.created_at.desc())
            .offset(offset)
            .limit(page_size)
        )
        return list(result.scalars().all()), total

    async def resolve_dispute(
        self, dispute_id: str, admin_id: str, data: ResolveDisputeRequest
    ) -> Dispute:
        # Both rows are locked so two resolutions (or a resolution and an auto-release) cannot
        # each pay out the same money.
        dispute = await self._get_dispute(dispute_id, lock=True)
        if dispute.status == "resolved":
            raise AppError(400, "ALREADY_RESOLVED", "Dispute is already resolved")

        from services.payment.service import PaymentService
        from services.wallet.service import WalletService

        payment_svc = PaymentService(self.db)
        order = await self._get_order(str(dispute.order_id))
        escrow = await payment_svc._get_escrow_for_order(str(order.id), lock=True)

        if escrow and data.resolution != "release_to_vendor" and escrow.status != EscrowStatus.HELD:
            raise AppError(
                409, "ESCROW_NOT_HELD",
                "This payment is no longer held (it is already "
                f"{escrow.status.lower().replace('_', ' ')}), so it cannot be paid out again",
            )

        if data.resolution == "split":
            if not data.vendor_amount_kobo or not data.refund_amount_kobo:
                raise ValidationException(
                    "vendor_amount_kobo and refund_amount_kobo are required for split resolution"
                )
            if not escrow:
                raise AppError(409, "NO_PAYMENT_TO_SPLIT", "There is no payment held for this order to split")
            # The delivery fee belongs to the rider, who is credited separately.
            splittable = escrow.amount_kobo - order.delivery_fee_kobo
            if data.vendor_amount_kobo + data.refund_amount_kobo > splittable:
                raise ValidationException(
                    "Split amounts exceed the payment less the delivery fee "
                    f"(at most ₦{splittable / 100:,.2f} can be shared)"
                )

        # 1. Transition order: DISPUTED → DISPUTE_RESOLVED (admin), and close the dispute. These
        #    are written before any money moves.
        order_svc = OrderService(self.db)
        await order_svc.transition(
            str(order.id), OrderStatus.DISPUTE_RESOLVED, admin_id, "admin",
            metadata={"resolution": data.resolution, "notes": data.notes},
        )
        dispute.status = "resolved"
        dispute.resolution = data.resolution
        dispute.resolution_notes = data.notes
        dispute.resolved_by = uuid.UUID(admin_id)
        dispute.resolved_at = datetime.now(UTC)

        # 2. Execute money action then advance order state
        if data.resolution == "release_to_vendor":
            await payment_svc.release_escrow(str(order.id))

        elif data.resolution == "refund_to_customer":
            # The rider still did the delivery, so they are paid whatever the outcome for the vendor.
            await WalletService(self.db).credit_rider_for_order(order)
            if escrow:
                await payment_svc.process_refund(
                    str(order.id), escrow.amount_kobo, admin_id, data.notes
                )
            else:
                await order_svc.transition(
                    str(order.id), OrderStatus.REFUND_INITIATED, admin_id, "system"
                )

        elif data.resolution == "split":
            # Vendor's portion goes to their wallet (no automatic transfer — they withdraw it via
            # a payout request an admin approves); the customer's portion is refunded.
            assert escrow and data.vendor_amount_kobo and data.refund_amount_kobo
            wallet = WalletService(self.db)
            await wallet.credit_rider_for_order(order)
            await wallet.credit_vendor_for_order(
                order, amount_kobo=data.vendor_amount_kobo, reason="dispute_split"
            )
            escrow.status = EscrowStatus.RELEASED
            escrow.refunded_amount_kobo = data.refund_amount_kobo
            await order_svc.transition(
                str(order.id), OrderStatus.PAYMENT_RELEASED, None, "system"
            )
            await order_svc.transition(
                str(order.id), OrderStatus.COMPLETED, None, "system"
            )
            # The refund goes last, once everything else is known to be accepted by the database.
            await self.db.flush()
            from services.payment.providers.registry import get_provider

            result = await get_provider(escrow.provider).refund(escrow.provider_ref, data.refund_amount_kobo)
            escrow.provider_metadata = {
                **(escrow.provider_metadata or {}),
                "refund_ref": result.refund_ref,
                "refund_amount_kobo": data.refund_amount_kobo,
                "refund_reason": "dispute_split",
            }

        return dispute

    # ── Admin helpers ─────────────────────────────────────────────────────────

    async def list_all_disputes(
        self, status: str | None, page: int, page_size: int
    ) -> tuple[list[Dispute], int]:
        query = select(Dispute)
        count_query = select(func.count()).select_from(Dispute)
        if status:
            # "Open" is everything still waiting on a decision.
            wanted = ["open", "under_review"] if status == "open" else [status]
            query = query.where(Dispute.status.in_(wanted))
            count_query = count_query.where(Dispute.status.in_(wanted))
        total = (await self.db.execute(count_query)).scalar_one()
        offset = (page - 1) * page_size
        result = await self.db.execute(
            query.order_by(Dispute.created_at.desc()).offset(offset).limit(page_size)
        )
        return list(result.scalars().all()), total

    async def get_dispute_detail(self, dispute_id: str) -> Dispute:
        return await self._get_dispute(dispute_id)

    # ── Private ───────────────────────────────────────────────────────────────

    async def _get_order(self, order_id: str) -> Order:
        result = await self.db.execute(
            select(Order).where(Order.id == uuid.UUID(order_id))
        )
        order = result.scalar_one_or_none()
        if not order:
            raise NotFoundException("Order not found")
        return order

    async def _get_dispute(self, dispute_id: str, *, lock: bool = False) -> Dispute:
        query = select(Dispute).where(Dispute.id == uuid.UUID(dispute_id))
        if lock:
            query = query.with_for_update().execution_options(populate_existing=True)
        result = await self.db.execute(query)
        dispute = result.scalar_one_or_none()
        if not dispute:
            raise NotFoundException("Dispute not found")
        return dispute
