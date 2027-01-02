from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from core.reasons import Reason

# ── Shared sub-objects ────────────────────────────────────────────────────────

class DeliveryAddress(BaseModel):
    street: str = Field(min_length=1)
    city: str = Field(min_length=1)
    state: str = Field(min_length=1)
    country: str = "Nigeria"
    # Local government area and a nearby landmark help the rider find the door.
    lga: str | None = Field(default=None, max_length=100)
    landmark: str | None = Field(default=None, max_length=200)
    notes: str | None = None
    # Who the rider should call on arrival. Falls back to the customer's account phone.
    phone: str | None = Field(default=None, max_length=20)
    # Where the customer actually is. Drives the delivery fee (distance = fuel). Optional here so
    # older clients keep working, in which case the fee falls back to the flat base fee.
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)


# ── Order items ───────────────────────────────────────────────────────────────

class OrderItemRequest(BaseModel):
    product_id: str
    quantity: int = Field(ge=1)
    # Required when the product lists sizes or units, and colours.
    size: str | None = Field(default=None, max_length=16)
    color: str | None = Field(default=None, max_length=24)


class OrderItemResponse(BaseModel):
    id: str
    product_id: str
    product_name: str
    product_image_url: str | None = None
    price_kobo: int
    quantity: int
    subtotal_kobo: int
    size: str | None = None
    color: str | None = None
    color: str | None = None

    model_config = {"from_attributes": True}


# ── Order events ──────────────────────────────────────────────────────────────

class OrderEventResponse(BaseModel):
    id: str
    from_state: str | None
    to_state: str
    actor_role: str | None
    metadata: dict | None
    created_at: str

    model_config = {"from_attributes": True}


# ── Order ─────────────────────────────────────────────────────────────────────

class CreateOrderRequest(BaseModel):
    vendor_id: str
    items: list[OrderItemRequest] = Field(min_length=1)
    delivery_address: DeliveryAddress
    customer_note: str | None = Field(default=None, max_length=300)


class StoreOrderRequest(BaseModel):
    vendor_id: str
    items: list[OrderItemRequest] = Field(min_length=1)
    # Optional note to this store's seller.
    customer_note: str | None = Field(default=None, max_length=300)


class CreateOrdersRequest(BaseModel):
    """One cart that spans several stores: an order per store, delivered to the same address."""
    stores: list[StoreOrderRequest] = Field(min_length=1, max_length=10)
    delivery_address: DeliveryAddress


class OrderResponse(BaseModel):
    id: str
    customer_id: str
    vendor_id: str
    vendor_name: str | None = None
    # Filled in by the admin endpoints so staff can contact both sides of an order.
    customer_name: str | None = None
    customer_phone: str | None = None
    customer_email: str | None = None
    vendor_phone: str | None = None
    vendor_email: str | None = None
    # What AVDAN earns on this order: the markup on the products, and its cut of the delivery fee.
    platform_product_gain_kobo: int | None = None
    platform_delivery_gain_kobo: int | None = None
    # What the vendor and the rider earn on this order (the rider gets the whole fee on orders
    # from before the delivery commission). Vendor is null on orders from before vendor prices.
    vendor_earning_kobo: int | None = None
    rider_earning_kobo: int | None = None
    rider_id: str | None = None
    # Filled in by the admin endpoints so staff can see who is fulfilling an order.
    rider_name: str | None = None
    rider_phone: str | None = None
    hub_id: str | None = None
    hub_name: str | None = None
    hub_lat: float | None = None
    hub_lng: float | None = None
    hub_address: str | None = None
    hub_description: str | None = None
    status: str
    total_kobo: int
    delivery_fee_kobo: int
    delivery_quote: dict | None = None
    delivery_address: dict
    # The customer's optional note to the seller. Only the owning customer and that vendor get it.
    customer_note: str | None = None
    # Only populated for the customer, and only while the order is out for delivery.
    delivery_code: str | None = None
    items: list[OrderItemResponse] = []
    created_at: str
    updated_at: str
    # When the rider last reported reaching the hub. Only the hub endpoints fill it in.
    arrived_at: str | None = None

    model_config = {"from_attributes": True}


class OrderDetailResponse(OrderResponse):
    events: list[OrderEventResponse] = []
    # Money actually sent back for this order. Only filled in for the customer who placed it.
    refunded_amount_kobo: int | None = None


class PendingDeliveryCode(BaseModel):
    order_id: str
    vendor_name: str | None = None
    delivery_code: str


class PaginatedOrdersResponse(BaseModel):
    items: list[OrderResponse]
    total: int
    page: int
    page_size: int
    # Admin list only: goods plus delivery over every matching order, not just this page.
    total_value_kobo: int | None = None


# ── Vendor actions ────────────────────────────────────────────────────────────

class RejectOrderRequest(BaseModel):
    reason: str = Field(min_length=1)


# ── Admin ─────────────────────────────────────────────────────────────────────

class AdminOverrideStatusRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    status: str = Field(min_length=1)
    reason: Reason
    # Delivered needs proof: the code the customer reads out, or a photo / signature of the handover.
    delivery_code: str | None = Field(default=None, max_length=6)
    proof_url: str | None = Field(default=None, max_length=500, pattern=r"^https://")


class DeliveryQuoteResponse(BaseModel):
    fee_kobo: int
    method: str  # "via_hub" | "direct" | "flat"
    vendor_to_hub_km: float | None
    hub_to_customer_km: float | None
    total_km: float | None
    base_fee_kobo: int
    per_km_kobo: int
    road_factor: float
    hub_name: str | None = None
    # Part of fee_kobo that comes from products with a special delivery fee (0 = none).
    special_fee_kobo: int = 0
    # Delivery promotion: fee_kobo is already net of discount_kobo; regular_fee_kobo is the
    # price without it. discount_kobo = 0 when no promo applies.
    regular_fee_kobo: int = 0
    discount_kobo: int = 0
    promo_label: str | None = None
    promo_percent: float = 0.0
    # Smallest order subtotal (kobo) the platform accepts; 0 = no minimum.
    min_order_kobo: int = 0
