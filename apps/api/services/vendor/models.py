import uuid
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, Numeric, String, Text, true
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from core.sizes import ordered, variant_key
from models.base import BaseModel

if TYPE_CHECKING:
    from services.auth.models import User
    from services.categories.models import Category

VendorStatus = str  # "pending" | "active" | "suspended" | "rejected" | "deleted"


class DeliveryZone(BaseModel):
    __tablename__ = "delivery_zones"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    vendors: Mapped[list["Vendor"]] = relationship("Vendor", back_populates="zone")


class Vendor(BaseModel):
    __tablename__ = "vendors"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(300), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    # Set when an admin deletes the vendor (status "deleted"). Nothing is removed; a Super Admin can restore.
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    # The vendor's own on/off switch (separate from admin approval in `status`). A closed store
    # stays visible to customers but cannot take new orders.
    is_open: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=true(), nullable=False
    )
    # The vendor's daily routine check (services/vendor/routine_check.py).
    routine_check_confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    routine_check_snoozed_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    zone_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("delivery_zones.id", ondelete="SET NULL"),
        nullable=True,
    )
    # Free-text address plus geocoded coordinates — nullable because geocoding at registration
    # is best-effort. A vendor without coordinates falls back to zone-based rider/hub matching.
    address: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Structured form of the address above (the string is composed from these). All nullable:
    # rows saved before these existed only have the free-text `address`.
    street: Mapped[str | None] = mapped_column(String(200), nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    lga: Mapped[str | None] = mapped_column(String(100), nullable=True)
    state: Mapped[str | None] = mapped_column(String(50), nullable=True)
    country: Mapped[str | None] = mapped_column(String(50), nullable=True)
    landmark: Mapped[str | None] = mapped_column(String(200), nullable=True)
    lat: Mapped[float | None] = mapped_column(Numeric(10, 8), nullable=True)
    lng: Mapped[float | None] = mapped_column(Numeric(11, 8), nullable=True)
    # Average of the visible vendor reviews, kept in step by ReviewService (0 = none yet).
    rating: Mapped[Decimal] = mapped_column(
        Numeric(3, 2), default=Decimal("0.00"), nullable=False
    )
    review_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    # Optional link to a Business: several independent vendor accounts (branches) that customers
    # see as one brand. Orders, products, payouts and logins all stay per vendor; this only groups
    # them for display, and only an admin can make or remove a link.
    business_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True, index=True
    )
    paystack_recipient_code: Mapped[str | None] = mapped_column(String(100), nullable=True)
    payout_account_number: Mapped[str | None] = mapped_column(String(20), nullable=True)
    payout_bank_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    payout_account_name: Mapped[str | None] = mapped_column(String(200), nullable=True)

    user: Mapped["User"] = relationship("User")
    zone: Mapped["DeliveryZone | None"] = relationship("DeliveryZone", back_populates="vendors")
    products: Mapped[list["Product"]] = relationship(
        "Product", back_populates="vendor", cascade="all, delete-orphan"
    )


class Product(BaseModel):
    __tablename__ = "products"

    vendor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("vendors.id", ondelete="CASCADE"),
        nullable=False,
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("categories.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    # The price customers see and pay (admin-set once approved). `vendor_price_kobo` is what the
    # vendor asked for and is paid; the difference is the platform's gain.
    price_kobo: Mapped[int] = mapped_column(Integer, nullable=False)
    vendor_price_kobo: Mapped[int] = mapped_column(
        Integer, nullable=False, default=lambda ctx: ctx.get_current_parameters()["price_kobo"]
    )
    # Platform-funded discount: price_kobo is already the discounted price customers pay,
    # compare_at_price_kobo the original shown price (null = no discount). discount_type is
    # FIXED (value in kobo) or PERCENT (value is a whole percent), kept so admin can edit it.
    compare_at_price_kobo: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # MARKUP or COMMISSION (services/vendor/pricing.py). The percent is the category's rate when
    # the product was last priced, so changing a category's rate never alters earlier products.
    pricing_model: Mapped[str] = mapped_column(String(12), nullable=False, default="MARKUP", server_default="MARKUP")
    commission_percent: Mapped[int | None] = mapped_column(Integer, nullable=True)
    discount_type: Mapped[str | None] = mapped_column(String(8), nullable=True)
    discount_value: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # PENDING (awaiting admin) | APPROVED (live) | REJECTED. Only APPROVED products are public.
    approval_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="APPROVED", server_default="APPROVED", index=True
    )
    rejection_reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Extra delivery charge per unit for bulky or awkward products (admin-set at approval),
    # added on top of the normal distance-based fee. 0 = none.
    special_delivery_fee_kobo: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    # Average of the visible product reviews, kept in step by ReviewService (0 = none yet).
    rating: Mapped[Decimal] = mapped_column(
        Numeric(3, 2), default=Decimal("0.00"), server_default="0", nullable=False
    )
    review_count: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    stock_qty: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    image_urls: Mapped[list] = mapped_column(JSONB, default=list, nullable=False)
    # Sizes on offer (footwear and clothing), in display order. Empty = no size choice.
    sizes: Mapped[list] = mapped_column(JSONB, default=list, server_default="[]", nullable=False)
    # Units per size; when set, stock_qty is always their sum. Empty on a product with sizes only
    # for ones listed before per-size stock existed, which share stock_qty until the vendor edits.
    size_stock: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}", nullable=False)

    # Colours on offer. When there are any, stock is counted per size and colour in
    # `variant_stock` ("size|colour" -> units) and `size_stock` is empty.
    colors: Mapped[list] = mapped_column(JSONB, default=list, server_default="[]", nullable=False)
    variant_stock: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}", nullable=False)
    # A price per size or unit: label -> {"vendor": paid to the vendor, "shown": before any
    # discount, "price": what the customer pays}. Empty = every size costs the product's price.
    size_prices: Mapped[dict] = mapped_column(JSONB, default=dict, server_default="{}", nullable=False)

    vendor: Mapped["Vendor"] = relationship("Vendor", back_populates="products")
    category: Mapped["Category | None"] = relationship("Category", back_populates="products")

    def set_size_stock(self, size_stock: dict[str, int]) -> None:
        """Replace the per-size stock and keep the size list and total in step with it."""
        # A new dict each time: SQLAlchemy doesn't notice a JSON value changed in place.
        self.size_stock = dict(size_stock)
        self.sizes = ordered(list(size_stock))
        self.stock_qty = sum(size_stock.values())

    def set_variants(self, colors: list[str], variant_stock: dict[str, int]) -> None:
        """Count stock per size and colour; the size list and total follow from it."""
        self.colors = list(colors)
        self.variant_stock = dict(variant_stock)
        self.size_stock = {}
        self.sizes = ordered(sorted({k.partition("|")[0] for k in variant_stock if k.partition("|")[0]}))
        self.stock_qty = sum(variant_stock.values())

    def clear_colors(self) -> None:
        self.colors, self.variant_stock = [], {}

    def stock_for(self, size: str | None, colour: str | None) -> int | None:
        """Units of one size and colour; None when the product does not count stock that finely."""
        if self.colors:
            return self.variant_stock.get(variant_key(size, colour), 0)
        if size and self.size_stock:
            return self.size_stock.get(size, 0)
        return None

    @property
    def category_name(self) -> str | None:
        if TYPE_CHECKING:
            from services.categories.models import Category as _Category  # noqa: F401
        cat = self.__dict__.get("category")
        return cat.name if cat is not None else None


class VendorMessage(BaseModel):
    """One message in the conversation between AVDAN staff and a vendor, mainly used while a
    vendor application is being reviewed ("your pickup location isn't set") so it can be fixed
    straight away. One thread per vendor; `read_at` is when the *other* side opened it."""

    __tablename__ = "vendor_messages"
    __table_args__ = (Index("ix_vendor_messages_vendor_created", "vendor_id", "created_at"),)

    vendor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("vendors.id", ondelete="CASCADE"), nullable=False
    )
    sender_role: Mapped[str] = mapped_column(String(10), nullable=False)  # "admin" | "vendor"
    sender_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Business(BaseModel):
    """One brand with several branches. Each branch is its own vendor account; the Business only
    groups them for customers. No branch outranks another."""

    __tablename__ = "businesses"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(300), unique=True, nullable=False, index=True)


class BusinessLinkRequest(BaseModel):
    """A vendor saying "we are a branch of X", waiting for an admin to vet and approve it.
    The target is an existing business, a standalone vendor (a business is created from the two),
    or just a brand name when the other branches are not on AVDAN yet."""

    __tablename__ = "business_link_requests"

    vendor_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("vendors.id", ondelete="CASCADE"), nullable=False, index=True
    )
    target_business_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("businesses.id", ondelete="SET NULL"), nullable=True
    )
    target_vendor_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("vendors.id", ondelete="SET NULL"), nullable=True
    )
    brand_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    note: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="pending", server_default="pending")
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    reason: Mapped[str | None] = mapped_column(String(500), nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
