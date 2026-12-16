import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from models.base import BaseModel


class EscrowStatus:
    INITIATED = "INITIATED"
    HELD = "HELD"
    PAYOUT_PENDING = "PAYOUT_PENDING"  # transfer queued at Paystack, awaiting transfer.success/failed
    RELEASED = "RELEASED"
    REFUNDED = "REFUNDED"
    PARTIALLY_REFUNDED = "PARTIALLY_REFUNDED"  # refunded less than was paid; AVDAN still has the rest
    FAILED = "FAILED"
    DUPLICATE = "DUPLICATE"  # a second or late payment for an order that no longer needs one: to be refunded


class EscrowTransaction(BaseModel):
    __tablename__ = "escrow_transactions"
    __table_args__ = (
        UniqueConstraint("provider", "provider_ref", "order_id", name="uq_escrow_provider_ref_order"),
    )

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="RESTRICT"),
        nullable=False,
    )
    provider: Mapped[str] = mapped_column(String(30), nullable=False)
    provider_ref: Mapped[str] = mapped_column(String(100), nullable=False)
    provider_metadata: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    amount_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), default=EscrowStatus.INITIATED, nullable=False
    )
    # What has been sent back to the customer (full refund, partial refund or dispute split).
    refunded_amount_kobo: Mapped[int | None] = mapped_column(Integer, nullable=True)


class RefundIntentStatus:
    SENDING = "SENDING"
    UNKNOWN = "UNKNOWN"
    SUCCEEDED = "SUCCEEDED"
    FAILED = "FAILED"


class RefundIntent(BaseModel):
    """A refund we decided to send, committed before Paystack is called (see refunds.py). One per
    escrow. No foreign keys on purpose: it is written on a second connection while the caller holds
    the escrow row locked, and a foreign key check would wait on that lock for ever."""

    __tablename__ = "refund_intents"
    __table_args__ = (UniqueConstraint("escrow_id", name="uq_refund_intent_escrow"),)

    escrow_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    order_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
    provider: Mapped[str] = mapped_column(String(30), nullable=False)
    provider_ref: Mapped[str] = mapped_column(String(100), nullable=False)
    amount_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    requested_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    refund_ref: Mapped[str | None] = mapped_column(String(100), nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False)
    attempted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class RiderPayoutStatus:
    PENDING = "PENDING"  # fee owed, no transfer attempted yet
    PAYOUT_PENDING = "PAYOUT_PENDING"  # transfer queued at Paystack, awaiting transfer.success/failed
    RELEASED = "RELEASED"
    FAILED = "FAILED"  # transfer failed, or rider has no payout account configured


class RiderPayout(BaseModel):
    """LEGACY — no longer written to. Riders are now paid through the wallet ledger
    (services/wallet); this table is kept only so pre-wallet test rows are not lost.

    The rider's side of an order's money movement — kept as its own table rather than a
    second row on escrow_transactions, since every existing PaymentService query assumes exactly
    one escrow row per order (`_get_escrow_for_order` uses `.scalar_one_or_none()`). Mirrors
    EscrowTransaction's status lifecycle so release_escrow's pending/webhook-confirms pattern
    applies unchanged; failure here never blocks or is blocked by the vendor's payout."""

    __tablename__ = "rider_payouts"
    __table_args__ = (
        UniqueConstraint("provider", "provider_ref", name="uq_rider_payout_provider_ref"),
    )

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )
    rider_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("riders.id", ondelete="RESTRICT"),
        nullable=False,
    )
    provider: Mapped[str | None] = mapped_column(String(30), nullable=True)
    provider_ref: Mapped[str | None] = mapped_column(String(100), nullable=True)
    provider_metadata: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    amount_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(30), default=RiderPayoutStatus.PENDING, nullable=False
    )
