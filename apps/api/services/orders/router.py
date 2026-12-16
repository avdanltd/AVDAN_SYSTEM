import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.dependencies import CurrentUser, require_role
from core.exceptions import ValidationException
from services.admin.schemas import OrderStatsResponse
from services.orders.schemas import (
    CreateOrderRequest,
    CreateOrdersRequest,
    DeliveryQuoteResponse,
    OrderDetailResponse,
    OrderEventResponse,
    OrderItemResponse,
    OrderResponse,
    PaginatedOrdersResponse,
    PendingDeliveryCode,
    RejectOrderRequest,
)
from services.orders.service import OrderService

router = APIRouter()


# ── Serialisers ───────────────────────────────────────────────────────────────

def _item_resp(item: object, vendor_view: bool = False) -> OrderItemResponse:
    from services.orders.models import OrderItem
    i: OrderItem = item  # type: ignore[assignment]
    # The vendor sees their own price, never the marked-up one the customer paid.
    price = i.vendor_price_kobo if vendor_view and i.vendor_price_kobo is not None else i.price_kobo
    return OrderItemResponse(
        id=str(i.id),
        product_id=str(i.product_id),
        product_name=i.product_name,
        product_image_url=i.product_image_url,
        price_kobo=price,
        quantity=i.quantity,
        subtotal_kobo=price * i.quantity,
        size=i.size,
        color=i.color,
    )


def _event_resp(event: object, hide_metadata: bool = False) -> OrderEventResponse:
    from services.orders.models import OrderEvent
    e: OrderEvent = event  # type: ignore[assignment]
    return OrderEventResponse(
        id=str(e.id),
        from_state=e.from_state,
        to_state=e.to_state,
        actor_role=e.actor_role,
        # A vendor only needs the story (what happened, when); the notes behind it can hold rider
        # ids, payment references, the customer's dispute text and hub QA notes.
        metadata=None if hide_metadata else e.event_metadata,
        created_at=e.created_at.isoformat(),
    )


def _total_for(o: object, vendor_view: bool) -> int:
    from services.orders.models import Order
    order: Order = o  # type: ignore[assignment]
    if vendor_view and order.vendor_total_kobo is not None:
        return order.vendor_total_kobo
    return order.total_kobo


def _first_name(name: str | None) -> str | None:
    parts = (name or "").split()
    return parts[0] if parts else None


def _order_resp(
    order: object,
    vendor_name: str | None = None,
    vendor_view: bool = False,
    customer_name: str | None = None,
) -> OrderResponse:
    from services.orders.models import Order
    o: Order = order  # type: ignore[assignment]
    return OrderResponse(
        id=str(o.id),
        # A vendor sees the customer's first name and the order ID, nothing else about them: no address,
        # phone, email, or even the customer's id. Otherwise vendors start dealing with customers
        # directly and bypass AVDAN. Riders collect from the vendor, so the vendor needs none of it.
        customer_id="" if vendor_view else str(o.customer_id),
        customer_name=_first_name(customer_name) if vendor_view else None,
        vendor_id=str(o.vendor_id),
        vendor_name=vendor_name,
        status=o.status,
        total_kobo=_total_for(o, vendor_view),
        delivery_fee_kobo=o.delivery_fee_kobo,
        delivery_quote=None if vendor_view else o.delivery_quote,
        delivery_address={} if vendor_view else o.delivery_address,
        customer_note=o.customer_note,
        items=[_item_resp(i, vendor_view) for i in (o.items or [])],
        created_at=o.created_at.isoformat(),
        updated_at=o.updated_at.isoformat(),
    )


def _order_detail_resp(
    order: object,
    vendor_name: str | None = None,
    vendor_view: bool = False,
    customer_name: str | None = None,
) -> OrderDetailResponse:
    from services.orders.models import Order
    o: Order = order  # type: ignore[assignment]
    return OrderDetailResponse(
        id=str(o.id),
        customer_id="" if vendor_view else str(o.customer_id),
        customer_name=_first_name(customer_name) if vendor_view else None,
        vendor_id=str(o.vendor_id),
        vendor_name=vendor_name,
        status=o.status,
        total_kobo=_total_for(o, vendor_view),
        delivery_fee_kobo=o.delivery_fee_kobo,
        delivery_quote=None if vendor_view else o.delivery_quote,
        delivery_address={} if vendor_view else o.delivery_address,
        customer_note=o.customer_note,
        items=[_item_resp(i, vendor_view) for i in (o.items or [])],
        events=[_event_resp(e, hide_metadata=vendor_view) for e in (o.events or [])],
        created_at=o.created_at.isoformat(),
        updated_at=o.updated_at.isoformat(),
    )


def _with_code(resp, order: object):  # type: ignore[no-untyped-def]
    """Attach the handover code for the customer's own view, only once the parcel is on the
    road — it is the customer's secret, so no other role's response ever carries it."""
    from services.orders.models import Order
    o: Order = order  # type: ignore[assignment]
    if o.status == "OUT_FOR_DELIVERY":
        resp.delivery_code = o.delivery_code
    return resp


async def _vendor_names(db: AsyncSession, order_list: list) -> dict:
    """Batch-fetch {vendor_id: vendor_name} for a list of orders — Order has no
    `vendor` relationship (see services/orders/models.py), so this mirrors the
    pattern already used in services/qa/router.py rather than lazy-loading one."""
    from sqlalchemy import select

    from services.vendor.models import Vendor

    vendor_ids = list({o.vendor_id for o in order_list})
    if not vendor_ids:
        return {}
    res = await db.execute(select(Vendor).where(Vendor.id.in_(vendor_ids)))
    return {v.id: v.name for v in res.scalars().all()}


# ── Customer endpoints ────────────────────────────────────────────────────────

async def _customer_names(db: AsyncSession, order_list: list) -> dict:
    """{customer_id: name} for the vendor's order screens; _order_resp trims it to the first name."""
    from sqlalchemy import select

    from services.auth.models import User

    ids = list({o.customer_id for o in order_list})
    if not ids:
        return {}
    res = await db.execute(select(User.id, User.name).where(User.id.in_(ids)))
    return {row[0]: row[1] for row in res.all()}


@router.post("", response_model=OrderResponse, status_code=201)
async def create_order(
    data: CreateOrderRequest,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = OrderService(db)
    order = await svc.create_order(current_user.user_id, data)
    vendor_names = await _vendor_names(db, [order])
    return _order_resp(order, vendor_name=vendor_names.get(order.vendor_id))


@router.post("/batch", response_model=list[OrderResponse], status_code=201)
async def create_orders(
    data: CreateOrdersRequest,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> list[OrderResponse]:
    """An order per store for one cart across stores. All or nothing: if any store can't take its
    order (closed, out of stock, below the minimum) nothing is created."""
    vendor_ids = [s.vendor_id for s in data.stores]
    if len(set(vendor_ids)) != len(vendor_ids):
        raise ValidationException("Each store can appear once")
    svc = OrderService(db)
    orders = [
        await svc.create_order(
            current_user.user_id,
            CreateOrderRequest(
                vendor_id=s.vendor_id,
                items=s.items,
                delivery_address=data.delivery_address,
                customer_note=s.customer_note,
            ),
        )
        for s in data.stores
    ]
    names = await _vendor_names(db, orders)
    return [_order_resp(o, vendor_name=names.get(o.vendor_id)) for o in orders]


@router.get("/delivery-quote", response_model=DeliveryQuoteResponse)
async def delivery_quote(
    vendor_id: str,
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    items: str | None = Query(
        default=None, description="Cart as 'product_id:qty,product_id:qty', so special delivery fees are included"
    ),
    _current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> DeliveryQuoteResponse:
    """What delivering from this vendor to these coordinates would cost — shown at checkout
    before the order exists, using the same calculation that prices the real order."""
    svc = OrderService(db)
    from services.analytics.service import AnalyticsService

    quantities: dict[str, int] = {}
    for part in (items or "").split(","):
        if not part.strip():
            continue
        try:
            pid, qty = part.strip().split(":")
            uuid.UUID(pid)
            quantities[pid] = quantities.get(pid, 0) + max(int(qty), 1)
        except ValueError as exc:
            raise ValidationException("Invalid items; use product_id:qty,product_id:qty") from exc
    quote = await svc.quote_delivery_for_vendor(vendor_id, {"lat": lat, "lng": lng}, list(quantities.items()))
    min_order = int((await AnalyticsService(db).get_config()).get("min_order_kobo", 0) or 0)
    return DeliveryQuoteResponse(**quote, min_order_kobo=min_order)


@router.get("", response_model=PaginatedOrdersResponse)
async def list_my_orders(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> PaginatedOrdersResponse:
    svc = OrderService(db)
    orders, total = await svc.list_customer_orders(current_user.user_id, page, page_size)
    vendor_names = await _vendor_names(db, orders)
    return PaginatedOrdersResponse(
        items=[_order_resp(o, vendor_name=vendor_names.get(o.vendor_id)) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/pending-delivery-codes", response_model=list[PendingDeliveryCode])
async def pending_delivery_codes(
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> list[PendingDeliveryCode]:
    """Delivery codes the customer still has to give a rider. Powers the in-app pop-up and the
    badge on My Orders — the code is the customer's own secret, so only they can read it."""
    orders = await OrderService(db).list_pending_delivery_codes(current_user.user_id)
    vendor_names = await _vendor_names(db, orders)
    return [
        PendingDeliveryCode(
            order_id=str(o.id),
            vendor_name=vendor_names.get(o.vendor_id),
            delivery_code=o.delivery_code,  # type: ignore[arg-type]
        )
        for o in orders
    ]


@router.get("/{order_id}", response_model=OrderDetailResponse)
async def get_my_order(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> OrderDetailResponse:
    svc = OrderService(db)
    order = await svc.get_customer_order(current_user.user_id, order_id)
    vendor_names = await _vendor_names(db, [order])
    resp = _with_code(_order_detail_resp(order, vendor_name=vendor_names.get(order.vendor_id)), order)
    from services.payment.service import PaymentService

    resp.refunded_amount_kobo = await PaymentService(db).refunded_kobo(order.id)
    return resp


@router.post("/{order_id}/cancel", response_model=OrderResponse)
async def cancel_order(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = OrderService(db)
    order = await svc.cancel_order(current_user.user_id, order_id)
    vendor_names = await _vendor_names(db, [order])
    return _order_resp(order, vendor_name=vendor_names.get(order.vendor_id))


# ── Vendor endpoints ──────────────────────────────────────────────────────────

@router.get("/vendor/incoming", response_model=PaginatedOrdersResponse)
async def list_vendor_orders(
    status: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> PaginatedOrdersResponse:
    svc = OrderService(db)
    orders, total = await svc.list_vendor_orders(
        current_user.user_id, status, page, page_size
    )
    names = await _customer_names(db, orders)
    return PaginatedOrdersResponse(
        items=[_order_resp(o, vendor_view=True, customer_name=names.get(o.customer_id)) for o in orders],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/vendor/stats", response_model=OrderStatsResponse)
async def vendor_order_stats(
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    group: str | None = Query(default=None),
    bucket: str | None = Query(default=None, pattern="^(day|week|month)$"),
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> OrderStatsResponse:
    """This vendor's order numbers for a period (Lagos dates): counts per status group and a
    day/week/month series, for the dashboard chart. Must stay above /vendor/{order_id}."""
    from services.admin.service import AdminService
    from services.vendor.service import VendorService

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    data = await AdminService(db).order_stats(date_from, date_to, group, bucket, vendor_id=vendor.id)
    return OrderStatsResponse(**data)


@router.get("/vendor/{order_id}", response_model=OrderDetailResponse)
async def get_vendor_order(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> OrderDetailResponse:
    svc = OrderService(db)
    order = await svc.get_vendor_order(current_user.user_id, order_id)
    names = await _customer_names(db, [order])
    return _order_detail_resp(order, vendor_view=True, customer_name=names.get(order.customer_id))


@router.post("/vendor/{order_id}/accept", response_model=OrderResponse)
async def accept_order(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = OrderService(db)
    order = await svc.accept_order(current_user.user_id, order_id)
    return _order_resp(order, vendor_view=True)


@router.post("/vendor/{order_id}/reject", response_model=OrderResponse)
async def reject_order(
    order_id: str,
    data: RejectOrderRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = OrderService(db)
    order = await svc.reject_order(current_user.user_id, order_id, data)
    return _order_resp(order, vendor_view=True)


@router.post("/vendor/{order_id}/ready", response_model=OrderResponse)
async def mark_order_ready(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = OrderService(db)
    order = await svc.mark_ready(current_user.user_id, order_id)
    return _order_resp(order, vendor_view=True)
