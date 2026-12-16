import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from models.base import Base, BaseModel


class Order(BaseModel):
    __tablename__ = "orders"

    customer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    vendor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("vendors.id", ondelete="RESTRICT"),
        nullable=False,
    )
    # rider_id and hub_id have no FK yet — tables added in Phase 6 and Phase 8
    rider_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    hub_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    status: Mapped[str] = mapped_column(String(40), default="PENDING", nullable=False)
    total_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    # Sum of the vendor's own prices for the items: the vendor's payout. total_kobo minus this
    # is the platform's gain. Null on orders placed before product approval existed.
    vendor_total_kobo: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # Rider's flat delivery fee for this order, computed once at checkout from platform_config's
    # delivery_fee_structure (base_fee_kobo + per_km_kobo * distance) — see
    # OrderService._calculate_delivery_fee. Stored rather than recomputed so a later change to
    # the fee structure or either party's address never alters what was already promised.
    delivery_fee_kobo: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # The rider's share of delivery_fee_kobo, snapshotted at checkout after AVDAN's delivery
    # commission. Null on orders placed before the commission existed: the rider got it all.
    rider_fee_kobo: Mapped[int | None] = mapped_column(Integer, nullable=True)
    delivery_address: Mapped[dict] = mapped_column(JSONB, nullable=False)
    # Breakdown behind delivery_fee_kobo: route legs (vendor -> hub -> customer), km, rates, and
    # the hub the fee was quoted against (dispatch routes the order through that same hub).
    delivery_quote: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    # 4-digit handover code. Shown only to the customer; the rider must enter it to mark the order
    # delivered, so the wallet credit that follows delivery is tied to a confirmed handover.
    delivery_code: Mapped[str | None] = mapped_column(String(6), nullable=True)
    # Optional "note to the seller" the customer writes at checkout. Visible to that vendor and the
    # customer only; riders keep delivery_address.notes, which vendors never see.
    customer_note: Mapped[str | None] = mapped_column(String(300), nullable=True)

    items: Mapped[list["OrderItem"]] = relationship(
        "OrderItem", back_populates="order", cascade="all, delete-orphan"
    )
    events: Mapped[list["OrderEvent"]] = relationship(
        "OrderEvent", back_populates="order", order_by="OrderEvent.created_at"
    )


class OrderItem(BaseModel):
    __tablename__ = "order_items"

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
    )
    product_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
    )
    # Snapshots — price/name/image at order time, never changed
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    # The size the customer picked; also written into product_name so every screen shows it.
    size: Mapped[str | None] = mapped_column(String(16), nullable=True)
    color: Mapped[str | None] = mapped_column(String(24), nullable=True)
    # Nullable: a product may genuinely have no image, and rows predating migration 0015 were
    # backfilled on a best-effort basis from the product's image at that moment.
    product_image_url: Mapped[str | None] = mapped_column(String(1024), nullable=True)
    price_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    subtotal_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    # What the vendor is paid per unit (price_kobo is the marked-up customer price). Null on
    # orders placed before product approval existed.
    vendor_price_kobo: Mapped[int | None] = mapped_column(Integer, nullable=True)

    order: Mapped["Order"] = relationship("Order", back_populates="items")


class OrderEvent(Base):
    """Append-only event log — no updated_at by design."""

    __tablename__ = "order_events"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=func.gen_random_uuid(),
    )
    order_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
    )
    from_state: Mapped[str | None] = mapped_column(String(40), nullable=True)
    to_state: Mapped[str] = mapped_column(String(40), nullable=False)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    actor_role: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # "metadata" is reserved by SQLAlchemy — mapped to the "metadata" column via column name arg
    event_metadata: Mapped[dict | None] = mapped_column(
        "metadata", JSONB, nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    order: Mapped["Order"] = relationship("Order", back_populates="events")
