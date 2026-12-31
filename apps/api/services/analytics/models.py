import uuid
from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column

from models.base import Base, BaseModel

# Default platform-wide settings — used when no DB row exists yet
DEFAULT_PLATFORM_CONFIG: dict = {
    "commission_rate_percent": 10,
    # Share of every delivery fee AVDAN keeps; the rider is paid the rest. Snapshotted per order.
    "delivery_commission_percent": 20,
    # Time-boxed discount on the distance-based delivery fee (never on special/bulky charges).
    # AVDAN funds it out of its own delivery cut; the rider's share is computed on the full fee.
    "delivery_promo": {"enabled": False, "percent": 10, "label": "Launch offer", "ends_at": None},
    "delivery_fee_structure": {
        "base_fee_kobo": 50000,
        "per_km_kobo": 10000,
        # Straight-line distance is multiplied by this to approximate real road distance.
        "road_factor": 1.3,
    },
    # Smallest amount a vendor/rider may request to withdraw (kobo) — keeps transfer fees sane.
    "min_withdrawal_kobo": 100000,
    # Average rider speed used for ETAs (km/h) — city traffic, not highway.
    "eta_avg_speed_kmh": 25,
    # Smallest order subtotal (kobo, before delivery) a customer may place. 0 = no minimum.
    "min_order_kobo": 0,
    "escrow_release_hours": 24,
    "order_cancellation_window_minutes": 30,
}


class PlatformConfig(BaseModel):
    """Singleton config row — key is always 'global'."""

    __tablename__ = "platform_config"

    key: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    value: Mapped[dict] = mapped_column(JSONB, nullable=False)


class AuditLog(Base):
    """Append-only audit trail — no updated_at by design."""

    __tablename__ = "audit_log"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=func.gen_random_uuid(),
    )
    actor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    action: Mapped[str] = mapped_column(String(60), nullable=False)
    target_type: Mapped[str] = mapped_column(String(60), nullable=False)
    target_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    before: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    after: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    actor_role: Mapped[str | None] = mapped_column(String(20), nullable=True)  # their role at the time
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)  # the note the actor had to write
    target_label: Mapped[str | None] = mapped_column(String(200), nullable=True)  # e.g. the vendor's name
    amount_kobo: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    reference: Mapped[str | None] = mapped_column(String(100), nullable=True)  # transaction / payout reference
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
