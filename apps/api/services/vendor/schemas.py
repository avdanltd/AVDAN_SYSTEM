from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

from core.address import StructuredAddressFields
from core.reasons import Reason
from core.sizes import clean_colours, clean_size, clean_size_stock, clean_variant_stock

# ── Product ──────────────────────────────────────────────────────────────────

class ProductResponse(BaseModel):
    id: str
    vendor_id: str
    category_id: str | None
    category_name: str | None
    name: str
    description: str | None
    # In the vendor's own view this is the vendor's price; the marked-up price customers pay
    # is never exposed to the vendor.
    price_kobo: int
    compare_at_price_kobo: int | None = None
    approval_status: str = "APPROVED"
    rejection_reason: str | None = None
    special_delivery_fee_kobo: int = 0
    available: bool
    stock_qty: int
    image_urls: list[str]
    sizes: list[str] = []
    # Units left per size; empty when the product shares one stock figure.
    size_stock: dict[str, int] = {}
    colors: list[str] = []
    # Units per "size|colour" when the product has colours.
    variant_stock: dict[str, int] = {}
    # The vendor's own price for each size or unit (empty = one price for all).
    size_prices: dict[str, int] = {}
    units_sold: int = 0  # filled on the vendor's own catalogue only
    # Vendor's own view only. On commission, price_kobo is the selling price they entered and
    # vendor_earning_kobo what is left after AVDAN's percent.
    pricing_model: str = "MARKUP"
    commission_percent: int | None = None
    vendor_earning_kobo: int | None = None

    model_config = {"from_attributes": True}

    @field_validator("vendor_id", "category_id", mode="before")
    @classmethod
    def uuid_to_str(cls, v: object) -> str | None:
        if v is None:
            return None
        return str(v)


class PublicProductResponse(BaseModel):
    """Extended product response for public listing — includes vendor info."""
    id: str
    vendor_id: str
    vendor_name: str
    vendor_slug: str
    # Where the vendor is, so customers can pick the ones nearest them (faster delivery).
    vendor_city: str | None = None
    vendor_state: str | None = None
    vendor_is_open: bool = True
    vendor_rating: float = 0
    vendor_review_count: int = 0
    # Average of this product's visible reviews (0 until it has any).
    rating: float = 0
    review_count: int = 0
    category_id: str | None
    category_name: str | None
    name: str
    description: str | None
    price_kobo: int
    # Pre-discount price to show struck through, when admin has put a discount on the product.
    compare_at_price_kobo: int | None = None
    # Extra delivery charge per unit for this product (0 = none), added to the normal fee.
    special_delivery_fee_kobo: int = 0
    available: bool
    stock_qty: int
    image_urls: list[str]
    sizes: list[str] = []
    # Units left per size; empty when the product shares one stock figure.
    size_stock: dict[str, int] = {}
    colors: list[str] = []
    variant_stock: dict[str, int] = {}
    # What customers pay for each size or unit: label -> {price_kobo, compare_at_price_kobo}.
    size_prices: dict[str, dict[str, int | None]] = {}
    created_at: str


class PaginatedProductsResponse(BaseModel):
    items: list[PublicProductResponse]
    total: int
    page: int
    page_size: int


class CreateProductRequest(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: str | None = None
    price_kobo: int = Field(gt=0, description="Price in kobo (must be > 0)")
    stock_qty: int = Field(default=0, ge=0)
    image_urls: list[str] = Field(default_factory=list)
    category_id: str | None = None
    pricing_model: Literal["MARKUP", "COMMISSION"] = "MARKUP"
    # Units per size for footwear and clothing. When given, stock_qty is their sum.
    size_stock: dict[str, int] = Field(default_factory=dict)

    colors: list[str] = Field(default_factory=list)
    # Units per "size|colour" (either part may be empty). When given, stock_qty is their sum.
    variant_stock: dict[str, int] = Field(default_factory=dict)
    # Price per size or unit, in kobo (what the vendor receives on markup, what customers pay on
    # commission). The product's own price becomes the lowest of them.
    size_prices: dict[str, int] = Field(default_factory=dict)

    @field_validator("colors")
    @classmethod
    def tidy_colors(cls, v: list[str]) -> list[str]:
        return clean_colours(v)

    @field_validator("variant_stock")
    @classmethod
    def tidy_variants(cls, v: dict[str, int]) -> dict[str, int]:
        return clean_variant_stock(v)

    @field_validator("size_prices")
    @classmethod
    def tidy_prices(cls, v: dict[str, int]) -> dict[str, int]:
        out: dict[str, int] = {}
        for label, price in v.items():
            if price <= 0:
                raise ValueError("Every size needs a price above zero.")
            out[clean_size(label)] = price
        return out

    @field_validator("size_stock")
    @classmethod
    def tidy_sizes(cls, v: dict[str, int]) -> dict[str, int]:
        return clean_size_stock(v)


class UpdateProductRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    price_kobo: int | None = Field(default=None, gt=0)
    stock_qty: int | None = Field(default=None, ge=0)
    image_urls: list[str] | None = None
    category_id: str | None = None
    pricing_model: Literal["MARKUP", "COMMISSION"] | None = None
    # Null leaves sizes alone; {} removes them (stock_qty applies again).
    size_stock: dict[str, int] | None = None

    colors: list[str] | None = None
    # Units per "size|colour" (either part may be empty). When given, stock_qty is their sum.
    variant_stock: dict[str, int] | None = None
    # Price per size or unit, in kobo (what the vendor receives on markup, what customers pay on
    # commission). The product's own price becomes the lowest of them.
    size_prices: dict[str, int] | None = None

    @field_validator("colors")
    @classmethod
    def tidy_colors(cls, v: list[str] | None) -> list[str] | None:
        return None if v is None else clean_colours(v)

    @field_validator("variant_stock")
    @classmethod
    def tidy_variants(cls, v: dict[str, int] | None) -> dict[str, int] | None:
        return None if v is None else clean_variant_stock(v)

    @field_validator("size_prices")
    @classmethod
    def tidy_prices(cls, v: dict[str, int] | None) -> dict[str, int] | None:
        if v is None:
            return None
        out: dict[str, int] = {}
        for label, price in v.items():
            if price <= 0:
                raise ValueError("Every size needs a price above zero.")
            out[clean_size(label)] = price
        return out

    @field_validator("size_stock")
    @classmethod
    def tidy_sizes(cls, v: dict[str, int] | None) -> dict[str, int] | None:
        return None if v is None else clean_size_stock(v)


class UpdateProductAvailabilityRequest(BaseModel):
    available: bool


class UpdateProductStockRequest(BaseModel):
    stock_qty: int | None = Field(default=None, ge=0, le=1_000_000)
    size_stock: dict[str, int] | None = None
    variant_stock: dict[str, int] | None = None

    @field_validator("variant_stock")
    @classmethod
    def check_variant_stock(cls, v: dict[str, int] | None) -> dict[str, int] | None:
        return None if v is None else clean_variant_stock(v)

    @field_validator("size_stock")
    @classmethod
    def check_size_stock(cls, v: dict[str, int] | None) -> dict[str, int] | None:
        return None if v is None else clean_size_stock(v)


# ── Vendor ────────────────────────────────────────────────────────────────────

class VendorResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: str | None
    logo_url: str | None
    status: str
    is_open: bool = True
    zone_id: str | None
    address: str | None = None
    street: str | None = None
    city: str | None = None
    lga: str | None = None
    state: str | None = None
    country: str | None = None
    landmark: str | None = None
    lat: float | None = None
    lng: float | None = None
    # Straight-line km from the caller's location; only set when the list was asked nearest-first.
    distance_km: float | None = None
    rating: float
    review_count: int = 0
    created_at: str
    # Set when the vendor is one branch of a business: customers see one brand with N branches.
    business_slug: str | None = None
    business_name: str | None = None
    branch_count: int = 1
    branch_places: list[str] = []

    model_config = {"from_attributes": True}

    @field_validator("zone_id", mode="before")
    @classmethod
    def uuid_to_str(cls, v: object) -> str | None:
        if v is None:
            return None
        return str(v)

    @field_validator("rating", mode="before")
    @classmethod
    def decimal_to_float(cls, v: object) -> float:
        return float(v)  # type: ignore[arg-type]

    @field_validator("lat", "lng", mode="before")
    @classmethod
    def coords_to_float(cls, v: object) -> float | None:
        return None if v is None else float(v)  # type: ignore[arg-type]


class VendorDetailResponse(VendorResponse):
    products: list[ProductResponse] = []
    has_payout_account: bool = False
    payout_bank_name: str | None = None
    payout_account_name: str | None = None


class SetStoreOpenRequest(BaseModel):
    is_open: bool


class UpdateVendorProfileRequest(StructuredAddressFields):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    logo_url: str | None = None
    # Re-geocoded server-side on every change (see VendorService.update_vendor_profile).
    address: str | None = Field(default=None, max_length=500)
    # Explicit map position (e.g. from the device's location). Wins over geocoding the address.
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)


class PaginatedVendorsResponse(BaseModel):
    items: list[VendorResponse]
    total: int
    page: int
    page_size: int


# ── Payout account ───────────────────────────────────────────────────────────

class BankResponse(BaseModel):
    name: str
    code: str


class VerifyAccountRequest(BaseModel):
    account_number: str = Field(min_length=10, max_length=10, pattern=r"^\d{10}$")
    bank_code: str = Field(min_length=1)


class VerifyAccountResponse(BaseModel):
    account_name: str
    account_number: str


class SavePayoutAccountRequest(BaseModel):
    account_number: str = Field(min_length=10, max_length=10, pattern=r"^\d{10}$")
    bank_code: str = Field(min_length=1)
    bank_name: str = Field(min_length=1)
    account_name: str = Field(min_length=1)


class PayoutAccountResponse(BaseModel):
    has_payout_account: bool
    account_number: str | None
    bank_name: str | None
    account_name: str | None


# ── Admin ─────────────────────────────────────────────────────────────────────

class UpdateVendorStatusRequest(BaseModel):
    status: Literal["active", "suspended", "rejected"]
    reason: Reason


class VendorReasonRequest(BaseModel):
    """Delete or restore a vendor: the note is compulsory."""
    reason: Reason


class AdminVendorResponse(VendorResponse):
    user_id: str
    # Required items this vendor has not filled in yet (labels), so admins see who needs chasing.
    missing: list[str] = []

    @field_validator("user_id", mode="before")
    @classmethod
    def user_id_to_str(cls, v: object) -> str:
        return str(v)


class PaginatedAdminVendorsResponse(BaseModel):
    """Admin list only. The public list keeps VendorResponse, which carries no owner details."""

    items: list[AdminVendorResponse]
    total: int
    page: int
    page_size: int


class VendorMessageResponse(BaseModel):
    id: str
    sender_role: str  # "admin" | "vendor"
    body: str
    created_at: str
    read: bool


class PostVendorMessageRequest(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


# ── Branches (businesses made of independent vendor accounts) ──────────────────

class BusinessSuggestion(BaseModel):
    kind: str  # "business" | "vendor"
    id: str
    name: str
    detail: str


class BusinessBranchInfo(BaseModel):
    vendor_id: str
    name: str
    place: str
    status: str
    is_you: bool = False


class MyBusiness(BaseModel):
    id: str
    name: str
    slug: str
    branches: list[BusinessBranchInfo]


class LinkRequestInfo(BaseModel):
    id: str
    status: str  # pending | approved | rejected | cancelled
    target_name: str | None = None
    note: str | None = None
    reason: str | None = None  # why it was rejected
    created_at: str


class MyBusinessStatus(BaseModel):
    business: MyBusiness | None = None
    request: LinkRequestInfo | None = None


class JoinRequestBody(BaseModel):
    business_id: str | None = None
    vendor_id: str | None = None
    brand_name: str | None = Field(default=None, max_length=255)
    note: str | None = Field(default=None, max_length=1000)


class BusinessDetailResponse(BaseModel):
    """What customers see for a brand: its branches, with the combined rating."""

    id: str
    name: str
    slug: str
    description: str | None = None
    logo_url: str | None = None
    rating: float = 0
    review_count: int = 0
    branch_count: int
    branches: list[VendorResponse]


class RoutineCheckConfirm(BaseModel):
    items: list[str]
