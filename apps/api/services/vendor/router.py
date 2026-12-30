import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from core.address import address_fields
from core.database import get_db
from core.dependencies import CurrentUser, require_role
from core.limiter import limiter
from services.vendor.pricing import COMMISSION, entered_prices, selling_price
from services.vendor.routine_check import confirm as routine_check_confirm
from services.vendor.routine_check import snooze as routine_check_snooze
from services.vendor.routine_check import status as routine_check_status
from services.vendor.schemas import (
    BankResponse,
    BusinessDetailResponse,
    BusinessSuggestion,
    CreateProductRequest,
    JoinRequestBody,
    MyBusinessStatus,
    PaginatedProductsResponse,
    PaginatedVendorsResponse,
    PayoutAccountResponse,
    PostVendorMessageRequest,
    ProductResponse,
    PublicProductResponse,
    RoutineCheckConfirm,
    SavePayoutAccountRequest,
    SetStoreOpenRequest,
    UpdateProductAvailabilityRequest,
    UpdateProductRequest,
    UpdateProductStockRequest,
    UpdateVendorProfileRequest,
    VendorDetailResponse,
    VendorMessageResponse,
    VendorResponse,
    VerifyAccountRequest,
    VerifyAccountResponse,
)
from services.vendor.service import VendorService

router = APIRouter()


def _attach_business(resps: list[VendorResponse], vendors: list, info: dict) -> None:
    """Fill each response's business label (slug, name, branch count, places) from `business_info`."""
    for resp, v in zip(resps, vendors, strict=True):
        biz = info.get(v.business_id) if v.business_id else None
        if biz:
            resp.business_slug, resp.business_name = biz["slug"], biz["name"]
            resp.branch_count, resp.branch_places = biz["count"], biz["places"]


def _message_response(m: object) -> VendorMessageResponse:
    from services.vendor.models import VendorMessage

    msg: VendorMessage = m  # type: ignore[assignment]
    return VendorMessageResponse(
        id=str(msg.id), sender_role=msg.sender_role, body=msg.body,
        created_at=msg.created_at.isoformat(), read=msg.read_at is not None,
    )


def _vendor_response(vendor: object) -> VendorResponse:
    from services.vendor.models import Vendor
    v: Vendor = vendor  # type: ignore[assignment]
    return VendorResponse(
        id=str(v.id),
        name=v.name,
        slug=v.slug,
        description=v.description,
        logo_url=v.logo_url,
        status=v.status,
        is_open=v.is_open,
        zone_id=str(v.zone_id) if v.zone_id else None,
        address=v.address,
        **address_fields(v),
        lat=float(v.lat) if v.lat is not None else None,
        lng=float(v.lng) if v.lng is not None else None,
        rating=float(v.rating),
        review_count=v.review_count,
        created_at=v.created_at.isoformat(),
    )


def _product_response(product: object, public: bool = False) -> ProductResponse:
    """The vendor's view of a product, with their own price. `public=True` is the storefront
    view: the approved, marked-up price customers pay."""
    from services.vendor.models import Product
    p: Product = product  # type: ignore[assignment]
    cat = getattr(p, "category", None)
    return ProductResponse(
        id=str(p.id),
        vendor_id=str(p.vendor_id),
        category_id=str(p.category_id) if p.category_id else None,
        category_name=cat.name if cat else None,
        name=p.name,
        description=p.description,
        price_kobo=p.price_kobo if public else (
            selling_price(p) if p.pricing_model == COMMISSION else p.vendor_price_kobo
        ),
        compare_at_price_kobo=p.compare_at_price_kobo if public else None,
        pricing_model="MARKUP" if public else p.pricing_model,
        commission_percent=None if public else p.commission_percent,
        vendor_earning_kobo=None if public else p.vendor_price_kobo,
        approval_status=p.approval_status,
        rejection_reason=None if public else p.rejection_reason,
        special_delivery_fee_kobo=p.special_delivery_fee_kobo,
        available=p.available,
        stock_qty=p.stock_qty,
        image_urls=p.image_urls or [],
        sizes=p.sizes or [],
        size_stock=p.size_stock or {},
        colors=p.colors or [],
        variant_stock=p.variant_stock or {},
        size_prices=entered_prices(p) if not public else {},
    )


def _public_product_response(product: object) -> PublicProductResponse:
    from services.vendor.models import Product
    p: Product = product  # type: ignore[assignment]
    v = p.vendor
    cat = getattr(p, "category", None)
    return PublicProductResponse(
        id=str(p.id),
        vendor_id=str(p.vendor_id),
        vendor_name=v.name,
        vendor_slug=v.slug,
        vendor_city=v.city,
        vendor_state=v.state,
        vendor_is_open=v.is_open,
        vendor_rating=float(v.rating),
        vendor_review_count=v.review_count,
        rating=float(p.rating),
        review_count=p.review_count,
        category_id=str(p.category_id) if p.category_id else None,
        category_name=cat.name if cat else None,
        name=p.name,
        description=p.description,
        price_kobo=p.price_kobo,
        compare_at_price_kobo=p.compare_at_price_kobo,
        special_delivery_fee_kobo=p.special_delivery_fee_kobo,
        available=p.available,
        stock_qty=p.stock_qty,
        image_urls=p.image_urls or [],
        sizes=p.sizes or [],
        size_stock=p.size_stock or {},
        colors=p.colors or [],
        variant_stock=p.variant_stock or {},
        size_prices={
            label: {
                "price_kobo": o["price"],
                "compare_at_price_kobo": o["shown"] if o["shown"] != o["price"] else None,
            }
            for label, o in (p.size_prices or {}).items()
        },
        created_at=p.created_at.isoformat(),
    )


def _vendor_detail_response(vendor: object, public: bool = False) -> VendorDetailResponse:
    from services.vendor.models import Vendor
    v: Vendor = vendor  # type: ignore[assignment]
    return VendorDetailResponse(
        id=str(v.id),
        name=v.name,
        slug=v.slug,
        description=v.description,
        logo_url=v.logo_url,
        status=v.status,
        zone_id=str(v.zone_id) if v.zone_id else None,
        address=v.address,
        **address_fields(v),
        lat=float(v.lat) if v.lat is not None else None,
        lng=float(v.lng) if v.lng is not None else None,
        rating=float(v.rating),
        review_count=v.review_count,
        created_at=v.created_at.isoformat(),
        products=[
            _product_response(p, public=True)
            for p in v.products
            if p.approval_status == "APPROVED" and p.available and p.stock_qty > 0
        ]
        if public
        else [_product_response(p) for p in v.products],
        # Bank details belong to the vendor (and admins), never to the public store page.
        has_payout_account=False if public else bool(v.paystack_recipient_code),
        payout_bank_name=None if public else v.payout_bank_name,
        payout_account_name=None if public else v.payout_account_name,
    )


# ── Public product endpoints (/products prefix, registered in main.py) ────────

products_router = APIRouter()


@products_router.get("", response_model=PaginatedProductsResponse)
async def list_products(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    category_id: str | None = Query(default=None),
    vendor_id: str | None = Query(default=None),
    search: str | None = Query(default=None),
    min_price_kobo: int | None = Query(default=None, ge=0),
    max_price_kobo: int | None = Query(default=None, ge=0),
    sort: str = Query(default="newest", pattern="^(newest|price_asc|price_desc|popular|nearest)$"),
    state: str | None = Query(default=None, max_length=50),
    lga: str | None = Query(default=None, max_length=100),
    near_lat: float | None = Query(default=None, ge=-90, le=90),
    near_lng: float | None = Query(default=None, ge=-180, le=180),
    business_slug: str | None = Query(default=None, max_length=300),
    deal: bool = Query(default=False, description="Only products with a platform discount (Today's deals)."),
    ids: str | None = Query(default=None, max_length=4000, description="Comma-separated product ids (for the wishlist)"),
    db: AsyncSession = Depends(get_db),
) -> PaginatedProductsResponse:
    svc = VendorService(db)
    products, total = await svc.list_products(
        page=page,
        page_size=page_size,
        category_id=category_id,
        vendor_id=vendor_id,
        search=search,
        min_price_kobo=min_price_kobo,
        max_price_kobo=max_price_kobo,
        sort=sort,
        state=state,
        lga=lga,
        near_lat=near_lat,
        near_lng=near_lng,
        business_slug=business_slug,
        deal=deal,
        ids=_uuid_list(ids),
    )
    return PaginatedProductsResponse(
        items=[_public_product_response(p) for p in products],
        total=total,
        page=page,
        page_size=page_size,
    )


@products_router.get("/{product_id}", response_model=dict)
async def get_product(
    product_id: str,
    db: AsyncSession = Depends(get_db),
) -> dict:
    svc = VendorService(db)
    product, related = await svc.get_product_by_id(product_id)
    product_data = _public_product_response(product).model_dump()
    product_data["related_products"] = [_public_product_response(p).model_dump() for p in related]
    product_data["similar_products"] = [_public_product_response(p).model_dump() for p in await svc.similar_products(product)]
    return product_data


def _uuid_list(raw: str | None) -> list[uuid.UUID] | None:
    """'a,b,c' -> UUIDs, skipping anything that isn't one (a stale id on a device must not fail the page)."""
    if not raw:
        return None
    out: list[uuid.UUID] = []
    for part in raw.split(","):
        try:
            out.append(uuid.UUID(part.strip()))
        except ValueError:
            continue
    return out


# ── Public vendor endpoints ───────────────────────────────────────────────────

@router.get("", response_model=PaginatedVendorsResponse)
async def list_vendors(
    zone_id: str | None = Query(default=None),
    search: str | None = Query(default=None),
    state: str | None = Query(default=None, max_length=50),
    lga: str | None = Query(default=None, max_length=100),
    near_lat: float | None = Query(default=None, ge=-90, le=90),
    near_lng: float | None = Query(default=None, ge=-180, le=180),
    group: bool = Query(default=False, description="Show each business once instead of every branch"),
    ids: str | None = Query(default=None, max_length=2000, description="Comma-separated vendor ids (for followed stores)"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedVendorsResponse:
    """Public vendor list. `state` / `lga` narrow by location; `near_lat` + `near_lng` order
    nearest-first and fill in each vendor's `distance_km`."""
    from services.orders.service import _haversine_km

    svc = VendorService(db)
    vendors, total = await svc.list_vendors(
        zone_id=zone_id, search=search, page=page, page_size=page_size,
        state=state, lga=lga, near_lat=near_lat, near_lng=near_lng, group=group,
        ids=_uuid_list(ids),
    )
    items = [_vendor_response(v) for v in vendors]
    _attach_business(items, vendors, await svc.business_info(vendors))
    if near_lat is not None and near_lng is not None:
        for resp in items:
            if resp.lat is not None and resp.lng is not None:
                resp.distance_km = round(_haversine_km(near_lat, near_lng, resp.lat, resp.lng), 1)
    return PaginatedVendorsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/business/{slug}", response_model=BusinessDetailResponse)
async def get_business(
    slug: str,
    near_lat: float | None = Query(default=None, ge=-90, le=90),
    near_lng: float | None = Query(default=None, ge=-180, le=180),
    db: AsyncSession = Depends(get_db),
) -> BusinessDetailResponse:
    """One brand and its active branches (nearest first when a location is given)."""
    from services.orders.service import _haversine_km

    svc = VendorService(db)
    biz, branches = await svc.get_business_by_slug(slug)
    items = [_vendor_response(v) for v in branches]
    for resp in items:
        if near_lat is not None and near_lng is not None and resp.lat is not None and resp.lng is not None:
            resp.distance_km = round(_haversine_km(near_lat, near_lng, resp.lat, resp.lng), 1)
    if near_lat is not None:
        items.sort(key=lambda r: (r.distance_km is None, r.distance_km or 0))
    reviews = sum(b.review_count for b in branches)
    rating = sum(float(b.rating) * b.review_count for b in branches) / reviews if reviews else 0.0
    lead = next((b for b in branches if b.description), branches[0])
    return BusinessDetailResponse(
        id=str(biz.id), name=biz.name, slug=biz.slug, description=lead.description,
        logo_url=next((b.logo_url for b in branches if b.logo_url), None),
        rating=round(rating, 2), review_count=reviews, branch_count=len(branches), branches=items,
    )


# ── Vendor-authenticated endpoints (/me routes MUST come before /{slug}) ─────

@router.get("/me", response_model=VendorDetailResponse)
async def get_my_vendor(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> VendorDetailResponse:
    svc = VendorService(db)
    vendor = await svc.get_or_create_vendor_for_user(current_user.user_id)
    response = _vendor_detail_response(vendor)
    sold = await svc.units_sold(vendor.id)
    for product in response.products:
        product.units_sold = sold.get(uuid.UUID(product.id), 0)
    return response


@router.get("/me/routine-check")
async def routine_check(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Whether the daily check is due, and the paid orders that have waited over 15 minutes."""
    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    return await routine_check_status(db, vendor)


@router.post("/me/routine-check/confirm")
async def confirm_routine_check(
    data: RoutineCheckConfirm,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    routine_check_confirm(vendor, data.items)
    return await routine_check_status(db, vendor)


@router.post("/me/routine-check/snooze")
async def snooze_routine_check(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    routine_check_snooze(vendor)
    return await routine_check_status(db, vendor)


@router.get("/me/attention")
async def my_attention(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, int]:
    """Counts of items waiting on this vendor, for the menu badges."""
    return await VendorService(db).attention_counts(current_user.user_id)


@router.get("/me/messages", response_model=list[VendorMessageResponse])
async def my_messages(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> list[VendorMessageResponse]:
    """The conversation with AVDAN staff. Opening it marks their messages as read."""
    from services.vendor.messages import list_thread

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    return [_message_response(m) for m in await list_thread(db, vendor.id, "vendor")]


@router.get("/me/messages/unread")
async def my_unread_messages(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> dict[str, int]:
    from services.vendor.messages import unread_count

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    return {"unread": await unread_count(db, vendor.id, "vendor")}


@router.post("/me/messages", response_model=VendorMessageResponse, status_code=201)
async def send_my_message(
    data: PostVendorMessageRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> VendorMessageResponse:
    from services.vendor.messages import announce, post_message

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    msg = await post_message(db, vendor, "vendor", current_user.user_id, data.body)
    out = _message_response(msg)
    await db.commit()
    await announce(db, msg)
    return out


@router.get("/me/business", response_model=MyBusinessStatus)
async def my_business(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> MyBusinessStatus:
    """Is this store part of a business, and is a request to join one waiting?"""
    from services.vendor import business as biz

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    return MyBusinessStatus(**await biz.my_status(db, vendor))


@router.get("/me/business/suggest", response_model=list[BusinessSuggestion])
async def suggest_business(
    q: str = Query(min_length=2, max_length=100),
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> list[BusinessSuggestion]:
    from services.vendor import business as biz

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    return [BusinessSuggestion(**s) for s in await biz.suggest(db, q, vendor.id)]


@router.post("/me/business/request", response_model=MyBusinessStatus, status_code=201)
@limiter.limit("10/hour")
async def request_to_join_business(
    request: Request,
    data: JoinRequestBody,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> MyBusinessStatus:
    """"We are a branch of ...": goes to an AVDAN admin, who vets it before anything is linked."""
    from services.vendor import business as biz

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    await biz.request_join(
        db, vendor, business_id=data.business_id, vendor_id=data.vendor_id,
        brand_name=data.brand_name, note=data.note,
    )
    return MyBusinessStatus(**await biz.my_status(db, vendor))


@router.delete("/me/business/request", response_model=MyBusinessStatus)
async def cancel_business_request(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> MyBusinessStatus:
    from services.vendor import business as biz

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    await biz.cancel_request(db, vendor)
    return MyBusinessStatus(**await biz.my_status(db, vendor))


@router.post("/me/business/leave", response_model=MyBusinessStatus)
async def leave_business(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> MyBusinessStatus:
    """This store steps out of its business. Other branches are not affected."""
    from services.vendor import business as biz

    vendor = await VendorService(db).get_or_create_vendor_for_user(current_user.user_id)
    await biz.leave(db, vendor)
    return MyBusinessStatus(**await biz.my_status(db, vendor))


@router.patch("/me", response_model=VendorResponse)
async def update_my_vendor(
    data: UpdateVendorProfileRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> VendorResponse:
    svc = VendorService(db)
    vendor = await svc.update_vendor_profile(current_user.user_id, data)
    return _vendor_response(vendor)


@router.patch("/me/open", response_model=VendorResponse)
async def set_store_open(
    data: SetStoreOpenRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> VendorResponse:
    """Open or close the store. A closed store stays listed but cannot take new orders."""
    vendor = await VendorService(db).set_store_open(current_user.user_id, data.is_open)
    return _vendor_response(vendor)


@router.post("/me/products", response_model=ProductResponse, status_code=201)
async def create_product(
    data: CreateProductRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> ProductResponse:
    svc = VendorService(db)
    product = await svc.create_product(current_user.user_id, data)
    return _product_response(product)


@router.patch("/me/products/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: str,
    data: UpdateProductRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> ProductResponse:
    svc = VendorService(db)
    product = await svc.update_product(current_user.user_id, product_id, data)
    return _product_response(product)


@router.delete("/me/products/{product_id}", status_code=204)
async def delete_product(
    product_id: str,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> None:
    svc = VendorService(db)
    await svc.delete_product(current_user.user_id, product_id)


@router.get("/me/banks", response_model=list[BankResponse])
async def list_banks(
    _current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> list[BankResponse]:
    svc = VendorService(db)
    banks = await svc.list_banks()
    return [BankResponse(name=b.name, code=b.code) for b in banks]


@router.post("/me/payout-account/verify", response_model=VerifyAccountResponse)
async def verify_payout_account(
    data: VerifyAccountRequest,
    _current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> VerifyAccountResponse:
    svc = VendorService(db)
    result = await svc.verify_payout_account(data.account_number, data.bank_code)
    from services.payment.providers.base import AccountVerifyResult
    r: AccountVerifyResult = result  # type: ignore[assignment]
    return VerifyAccountResponse(account_name=r.account_name, account_number=r.account_number)


@router.post("/me/payout-account", response_model=PayoutAccountResponse)
async def save_payout_account(
    data: SavePayoutAccountRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> PayoutAccountResponse:
    svc = VendorService(db)
    vendor = await svc.save_payout_account(
        current_user.user_id,
        data.account_number,
        data.bank_code,
        data.bank_name,
        data.account_name,
    )
    return PayoutAccountResponse(
        has_payout_account=True,
        account_number=vendor.payout_account_number,
        bank_name=vendor.payout_bank_name,
        account_name=vendor.payout_account_name,
    )


@router.get("/me/payout-account", response_model=PayoutAccountResponse)
async def get_payout_account(
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> PayoutAccountResponse:
    svc = VendorService(db)
    vendor = await svc.get_payout_account(current_user.user_id)
    return PayoutAccountResponse(
        has_payout_account=bool(vendor.paystack_recipient_code),
        account_number=vendor.payout_account_number,
        bank_name=vendor.payout_bank_name,
        account_name=vendor.payout_account_name,
    )


@router.patch("/me/products/{product_id}/availability", response_model=ProductResponse)
async def set_product_availability(
    product_id: str,
    data: UpdateProductAvailabilityRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> ProductResponse:
    svc = VendorService(db)
    product = await svc.set_product_availability(
        current_user.user_id, product_id, data.available
    )
    return _product_response(product)


@router.patch("/me/products/{product_id}/stock", response_model=ProductResponse)
async def set_product_stock(
    product_id: str,
    data: UpdateProductStockRequest,
    current_user: CurrentUser = Depends(require_role("vendor")),
    db: AsyncSession = Depends(get_db),
) -> ProductResponse:
    svc = VendorService(db)
    product = await svc.set_product_stock(current_user.user_id, product_id, data)
    return _product_response(product)


# ── Public slug endpoint (MUST come after /me routes) ─────────────────────────

@router.get("/{slug}", response_model=VendorDetailResponse)
async def get_vendor_by_slug(
    slug: str,
    db: AsyncSession = Depends(get_db),
) -> VendorDetailResponse:
    svc = VendorService(db)
    vendor = await svc.get_vendor_by_slug(slug)
    return _vendor_detail_response(vendor, public=True)
