
from datetime import datetime

from fastapi import APIRouter, Depends, File, Query, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from core.address import address_fields
from core.database import get_db
from core.dependencies import CurrentUser, require_role
from core.redis import get_redis
from services.orders.schemas import OrderItemResponse, OrderResponse, PaginatedOrdersResponse
from services.qa.schemas import (
    EvidenceUploadResponse,
    HubAnalyticsResponse,
    HubResponse,
    IncomingDeliveryResponse,
    QAFailRequest,
    QAPassRequest,
    UpdateMyHubRequest,
)
from services.qa.service import QAService

router = APIRouter()



def _order_resp(
    order: object, vendor_name: str | None = None, arrived_at: datetime | None = None
) -> OrderResponse:
    from services.orders.models import Order
    o: Order = order  # type: ignore[assignment]
    # A hub checks goods, not people: no customer id, name, phone or address. Riders get the address
    # on the delivery leg; the hub never needs it.
    return OrderResponse(
        id=str(o.id),
        customer_id="",
        vendor_id=str(o.vendor_id),
        vendor_name=vendor_name,
        status=o.status,
        total_kobo=o.total_kobo,
        delivery_fee_kobo=o.delivery_fee_kobo,
        delivery_address={},
        items=[
            OrderItemResponse(
                id=str(i.id),
                product_id=str(i.product_id),
                product_name=i.product_name,
                product_image_url=i.product_image_url,
                price_kobo=i.price_kobo,
                quantity=i.quantity,
                subtotal_kobo=i.subtotal_kobo,
                size=i.size,
                color=i.color,
            )
            for i in (o.items or [])
        ],
        created_at=o.created_at.isoformat(),
        updated_at=o.updated_at.isoformat(),
        arrived_at=arrived_at.isoformat() if arrived_at else None,
    )


async def _hub_order_resp(svc: QAService, order: object, vendor_name: str | None = None) -> OrderResponse:
    from services.orders.models import Order
    o: Order = order  # type: ignore[assignment]
    arrived = await svc.arrival_times([o.id])
    return _order_resp(o, vendor_name=vendor_name, arrived_at=arrived.get(o.id))


@router.get("/incoming", response_model=list[IncomingDeliveryResponse])
async def list_incoming_deliveries(
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
    redis=Depends(get_redis),  # noqa: ANN001
) -> list[IncomingDeliveryResponse]:
    """Riders on their way to this hub, soonest first, with live ETA and a phone number to call."""
    rows = await QAService(db).list_incoming(current_user.user_id, redis)
    return [IncomingDeliveryResponse(**r) for r in rows]


@router.get("/attention")
async def hub_attention(
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, int]:
    """Parcels at this hub that need a person: arrived and not yet received, or mid-QA."""
    return {"orders": await QAService(db).attention_count(current_user.user_id)}


@router.get("/orders/inbound", response_model=PaginatedOrdersResponse)
async def list_inbound_orders(
    status: str | None = Query(default=None, description="Comma-separated OrderStatus values"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    sort: str = Query(default="asc", pattern="^(asc|desc)$", description="By order creation time"),
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> PaginatedOrdersResponse:
    from sqlalchemy import select

    from services.vendor.models import Vendor
    svc = QAService(db)
    status_filter = [s.strip() for s in status.split(",") if s.strip()] if status else None
    orders, total = await svc.list_inbound_orders(
        current_user.user_id, page, page_size, status_filter=status_filter,
        newest_first=sort == "desc",
    )
    vendor_ids = list({o.vendor_id for o in orders})
    vendors: dict = {}
    if vendor_ids:
        res = await db.execute(select(Vendor).where(Vendor.id.in_(vendor_ids)))
        vendors = {v.id: v.name for v in res.scalars().all()}
    arrived = await svc.arrival_times([o.id for o in orders])
    return PaginatedOrdersResponse(
        items=[
            _order_resp(o, vendor_name=vendors.get(o.vendor_id), arrived_at=arrived.get(o.id))
            for o in orders
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/orders/{order_id}", response_model=OrderResponse)
async def get_hub_order(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    from sqlalchemy import select

    from services.vendor.models import Vendor
    svc = QAService(db)
    order = await svc.get_order_for_agent(current_user.user_id, order_id)
    vendor_result = await db.execute(select(Vendor).where(Vendor.id == order.vendor_id))
    vendor = vendor_result.scalar_one_or_none()
    return await _hub_order_resp(svc, order, vendor_name=vendor.name if vendor else None)


@router.post("/orders/{order_id}/receive", response_model=OrderResponse)
async def receive_order(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = QAService(db)
    order = await svc.receive_order(current_user.user_id, order_id)
    return await _hub_order_resp(svc, order)


@router.post("/orders/{order_id}/qa/pass", response_model=OrderResponse)
async def qa_pass(
    order_id: str,
    data: QAPassRequest | None = None,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = QAService(db)
    order = await svc.qa_pass(current_user.user_id, order_id, data.notes if data else None)
    return await _hub_order_resp(svc, order)


@router.post("/orders/{order_id}/qa/fail", response_model=OrderResponse)
async def qa_fail(
    order_id: str,
    data: QAFailRequest,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    svc = QAService(db)
    order = await svc.qa_fail(current_user.user_id, order_id, data)
    return await _hub_order_resp(svc, order)


@router.post("/orders/{order_id}/qa/send-back", response_model=OrderResponse)
async def send_back_to_vendor(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    """A failed parcel has gone back to the vendor."""
    svc = QAService(db)
    order = await svc.send_back_to_vendor(current_user.user_id, order_id)
    return await _hub_order_resp(svc, order)


@router.post("/orders/{order_id}/qa/replacement-received", response_model=OrderResponse)
async def replacement_received(
    order_id: str,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> OrderResponse:
    """The vendor's replacement is here: start a new inspection."""
    svc = QAService(db)
    order = await svc.replacement_received(current_user.user_id, order_id)
    return await _hub_order_resp(svc, order)


@router.post("/orders/{order_id}/qa/evidence", response_model=EvidenceUploadResponse)
async def upload_evidence(
    order_id: str,
    file: UploadFile = File(...),
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> EvidenceUploadResponse:
    # Stored on R2, not local disk. The previous implementation wrote under ./media, which did
    # not survive a container restart and broke outright with more than one API replica.
    from services.storage.service import StorageService

    contents = await file.read()
    content_type = file.content_type or "image/jpeg"

    # Check the order before storing anything: only this hub's order, while it is being inspected.
    svc = QAService(db)
    await svc.assert_can_add_evidence(current_user.user_id, order_id)

    storage = StorageService()
    key = await storage.put_object(
        prefix="qa-evidence",
        body=contents,
        content_type=content_type,
        scope_id=order_id,
    )

    # QA evidence is dispute material, so it is NOT public. What we record is the API read path,
    # which role-checks the caller and then redirects to a short-lived presigned URL.
    filename = key.rsplit("/", 1)[-1]
    url = f"/uploads/qa-evidence/{order_id}/{filename}"

    await svc.add_evidence_url(current_user.user_id, order_id, url)

    return EvidenceUploadResponse(url=url, filename=filename)


# The filename is a query parameter: the web apps' proxy skips paths ending in an image extension.
@router.delete("/orders/{order_id}/qa/evidence", status_code=204)
async def remove_evidence(
    order_id: str,
    filename: str = Query(min_length=1),
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> None:
    await QAService(db).remove_evidence(current_user.user_id, order_id, filename)


@router.get("/analytics", response_model=HubAnalyticsResponse)
async def hub_analytics(
    period_days: int = Query(default=7, ge=1, le=90),
    current_user: CurrentUser = Depends(require_role("agent", "super_admin")),
    db: AsyncSession = Depends(get_db),
) -> HubAnalyticsResponse:
    svc = QAService(db)
    data = await svc.get_hub_analytics(current_user.user_id, period_days)
    return HubAnalyticsResponse(**data)


def _hub_response(hub: object) -> HubResponse:
    from services.qa.models import AgentHub
    h: AgentHub = hub  # type: ignore[assignment]
    return HubResponse(
        id=str(h.id),
        name=h.name,
        active=h.active,
        capacity=h.capacity,
        lat=float(h.lat) if h.lat is not None else None,
        lng=float(h.lng) if h.lng is not None else None,
        address=h.address,
        **address_fields(h),
        description=h.description,
    )


@router.get("/me", response_model=HubResponse)
async def get_my_hub(
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> HubResponse:
    """The hub this agent works at, with the details they can edit."""
    return _hub_response(await QAService(db).get_hub_for_agent(current_user.user_id))


@router.patch("/me", response_model=HubResponse)
async def update_my_hub(
    data: UpdateMyHubRequest,
    current_user: CurrentUser = Depends(require_role("agent")),
    db: AsyncSession = Depends(get_db),
) -> HubResponse:
    return _hub_response(await QAService(db).update_my_hub(current_user.user_id, data))
