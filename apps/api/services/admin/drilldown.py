"""Admin dashboard drill-downs: online riders (with live distances), revenue and GMV breakdowns.

Each number on the admin dashboard cards links to one of these, so the list behind a card and
the card itself are computed with the same rules (see `AnalyticsService.get_overview`).
"""
from __future__ import annotations

import math
import uuid
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import NotFoundException
from services.admin.finance import Line
from services.analytics.service import _TERMINAL_STATES, AnalyticsService
from services.auth.models import User
from services.dispatch.models import Rider
from services.orders.models import Order
from services.payment.models import EscrowStatus, EscrowTransaction
from services.vendor.models import Vendor

_LAGOS = "Africa/Lagos"
# Statuses whose orders never became money: unpaid, cancelled or rejected before payment.
NO_VALUE_STATUSES = ["PENDING", "CANCELLED", "VENDOR_REJECTED"]
_MAX_ASSIGNMENTS_ROUTED = 10


# ── Schemas ───────────────────────────────────────────────────────────────────

class OnlineRider(BaseModel):
    id: str
    name: str | None
    phone: str | None
    vehicle_type: str | None
    lat: float | None
    lng: float | None
    last_seen: str
    active_assignments: int


class Leg(BaseModel):
    """Distance from the rider's current position to a point. `method` says how it was worked
    out: "road" (routing service) or "straight" (as the crow flies, a fallback)."""
    distance_m: int
    duration_s: int | None
    method: str


class Party(BaseModel):
    name: str | None
    phone: str | None
    address: str | None
    lat: float | None
    lng: float | None


class Assignment(BaseModel):
    order_id: str
    status: str
    created_at: str
    vendor: Party
    customer: Party
    to_vendor: Leg | None  # None when the rider's or vendor's position is unknown
    to_customer: Leg | None


class RiderLive(BaseModel):
    rider: OnlineRider
    online: bool
    assignment_count: int
    assignments: list[Assignment]


class RevenueRow(BaseModel):
    order_id: str
    vendor_name: str | None
    state: str  # "released" | "pending"
    at: str  # when the payment was released, or when the held payment last changed
    order_total_kobo: int
    markup_kobo: int
    commission_kobo: int
    delivery_cut_kobo: int
    revenue_kobo: int


class RevenueBreakdown(BaseModel):
    date: str
    released_kobo: int
    released_revenue_kobo: int = 0  # equals released_kobo and the dashboard's figure
    pending_kobo: int
    released_count: int
    pending_count: int
    rows: list[RevenueRow]


class GmvPoint(BaseModel):
    day: str
    orders: int
    gmv_kobo: int


class GmvVendor(BaseModel):
    vendor_id: str
    vendor_name: str | None
    orders: int
    gmv_kobo: int


class GmvStatus(BaseModel):
    status: str
    orders: int
    gmv_kobo: int


class GmvBreakdown(BaseModel):
    date_from: str | None
    date_to: str | None
    gmv_kobo: int  # goods value of paid orders (what the dashboard card has always meant by GMV)
    delivery_kobo: int  # delivery fees on those same orders
    orders: int
    average_order_kobo: int
    by_day: list[GmvPoint]
    by_vendor: list[GmvVendor]
    by_status: list[GmvStatus]


# ── Helpers ───────────────────────────────────────────────────────────────────

def haversine_m(a: tuple[float, float], b: tuple[float, float]) -> int:
    """Straight-line distance in metres between two (lat, lng) points."""
    lat1, lng1, lat2, lng2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return int(2 * 6_371_000 * math.asin(math.sqrt(h)))


def _num(value: object) -> float | None:
    return float(value) if value is not None else None  # type: ignore[arg-type]


def _lagos_day_bounds(day: date) -> tuple[datetime, datetime]:
    return datetime.combine(day, time.min), datetime.combine(day + timedelta(days=1), time.min)


class DrilldownService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ── Riders ────────────────────────────────────────────────────────────────

    async def _assignment_counts(self, rider_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
        if not rider_ids:
            return {}
        rows = await self.db.execute(
            select(Order.rider_id, func.count())
            .where(Order.rider_id.in_(rider_ids), Order.status.not_in(list(_TERMINAL_STATES)))
            .group_by(Order.rider_id)
        )
        return {rid: n for rid, n in rows.all()}

    @staticmethod
    def _rider_row(rider: Rider, name: str | None, phone: str | None, count: int) -> OnlineRider:
        return OnlineRider(
            id=str(rider.id), name=name, phone=phone, vehicle_type=rider.vehicle_type,
            lat=_num(rider.lat), lng=_num(rider.lng), last_seen=rider.updated_at.isoformat(),
            active_assignments=count,
        )

    async def online_riders(self) -> list[OnlineRider]:
        rows = (await self.db.execute(
            select(Rider, User.name, User.phone)
            .join(User, User.id == Rider.user_id)
            .where(Rider.online.is_(True))
            .order_by(User.name)
        )).all()
        counts = await self._assignment_counts([r.id for r, _, _ in rows])
        return [self._rider_row(r, n, p, counts.get(r.id, 0)) for r, n, p in rows]

    async def _leg(self, origin: tuple[float, float] | None, dest: tuple[float, float] | None,
                   provider: object | None) -> Leg | None:
        if origin is None or dest is None:
            return None
        if provider is not None:
            result = await provider.route(origin, dest)  # type: ignore[attr-defined]
            if result is not None:
                return Leg(distance_m=result.distance_m, duration_s=result.duration_s, method="road")
        return Leg(distance_m=haversine_m(origin, dest), duration_s=None, method="straight")

    async def rider_live(self, rider_id: str) -> RiderLive:
        from services.routing.providers import get_route_provider

        try:
            rid = uuid.UUID(rider_id)
        except ValueError:
            raise NotFoundException("Rider") from None
        row = (await self.db.execute(
            select(Rider, User.name, User.phone).join(User, User.id == Rider.user_id).where(Rider.id == rid)
        )).first()
        if row is None:
            raise NotFoundException("Rider")
        rider, name, phone = row

        orders = list((await self.db.execute(
            select(Order)
            .where(Order.rider_id == rid, Order.status.not_in(list(_TERMINAL_STATES)))
            .order_by(Order.created_at)
        )).scalars().all())

        vendor_ids = list({o.vendor_id for o in orders})
        customer_ids = list({o.customer_id for o in orders})
        vendors = {}
        if vendor_ids:
            vendors = {v.id: (v, ph) for v, ph in (await self.db.execute(
                select(Vendor, User.phone).join(User, User.id == Vendor.user_id).where(Vendor.id.in_(vendor_ids))
            )).all()}
        customers = {}
        if customer_ids:
            customers = {i: (n, p) for i, n, p in (await self.db.execute(
                select(User.id, User.name, User.phone).where(User.id.in_(customer_ids))
            )).all()}

        here = (float(rider.lat), float(rider.lng)) if rider.lat is not None and rider.lng is not None else None
        provider = get_route_provider()
        assignments: list[Assignment] = []
        for idx, o in enumerate(orders):
            vendor, v_phone = vendors.get(o.vendor_id, (None, None))
            c_name, c_phone = customers.get(o.customer_id, (None, None))
            addr = o.delivery_address or {}
            v_pt = (float(vendor.lat), float(vendor.lng)) if vendor and vendor.lat is not None and vendor.lng is not None else None
            c_lat, c_lng = addr.get("lat"), addr.get("lng")
            c_pt = (float(c_lat), float(c_lng)) if c_lat is not None and c_lng is not None else None
            # Road distances cost a routing call each, so only the first few assignments get them.
            use = provider if idx < _MAX_ASSIGNMENTS_ROUTED else None
            assignments.append(Assignment(
                order_id=str(o.id), status=o.status, created_at=o.created_at.isoformat(),
                vendor=Party(
                    name=vendor.name if vendor else None, phone=v_phone,
                    address=vendor.address if vendor else None,
                    lat=v_pt[0] if v_pt else None, lng=v_pt[1] if v_pt else None,
                ),
                customer=Party(
                    name=c_name, phone=c_phone, address=_address_text(addr),
                    lat=c_pt[0] if c_pt else None, lng=c_pt[1] if c_pt else None,
                ),
                to_vendor=await self._leg(here, v_pt, use),
                to_customer=await self._leg(here, c_pt, use),
            ))
        return RiderLive(
            rider=self._rider_row(rider, name, phone, len(orders)), online=rider.online,
            assignment_count=len(orders), assignments=assignments,
        )

    # ── Revenue ───────────────────────────────────────────────────────────────

    async def revenue(self, day: date | None) -> RevenueBreakdown:
        """Platform revenue per order: released on `day` (Lagos date, default today, dated by the
        release event), plus every order whose money is still held and so is not revenue yet."""
        from services.admin.finance import FinanceService

        config = await AnalyticsService(self.db).get_config()
        rate = config["commission_rate_percent"] / 100
        day = day or self._today_lagos()
        start, end = (d.replace(tzinfo=ZoneInfo(_LAGOS)) for d in _lagos_day_bounds(day))

        lines = await FinanceService(self.db).released_lines(start, end)
        names: dict[uuid.UUID, str] = {}
        if lines:
            names = dict((await self.db.execute(
                select(Vendor.id, Vendor.name).where(Vendor.id.in_({ln.order.vendor_id for ln in lines}))
            )).all())
        pending = (await self.db.execute(
            select(Order, Vendor.name, EscrowTransaction.updated_at)
            .join(EscrowTransaction, EscrowTransaction.order_id == Order.id)
            .join(Vendor, Vendor.id == Order.vendor_id)
            .where(
                EscrowTransaction.status.in_([EscrowStatus.HELD, EscrowStatus.PAYOUT_PENDING]),
                Order.id.notin_([ln.order.id for ln in lines]),
            )
            .order_by(EscrowTransaction.updated_at.desc())
        )).all()

        rows = [self._released_row(ln, names.get(ln.order.vendor_id)) for ln in lines]
        rows += [self._pending_row(o, v, at, rate) for o, v, at in pending]
        released_kobo = sum(ln.avdan for ln in lines)
        return RevenueBreakdown(
            date=day.isoformat(),
            released_revenue_kobo=released_kobo,
            released_kobo=released_kobo,
            pending_kobo=sum(r.revenue_kobo for r in rows if r.state == "pending"),
            released_count=len(lines), pending_count=len(pending), rows=rows,
        )

    @staticmethod
    def _released_row(line: Line, vendor_name: str | None) -> RevenueRow:
        # The same figures the Financial Tracker reports, so a dispute split shows what was kept.
        o = line.order
        cut = o.delivery_fee_kobo - o.rider_fee_kobo if o.rider_fee_kobo is not None else 0
        product = line.avdan - cut
        markup, commission = (product, 0) if o.vendor_total_kobo is not None else (0, product)
        return RevenueRow(
            order_id=str(o.id), vendor_name=vendor_name, state="released",
            at=line.released_at.isoformat(),  # type: ignore[union-attr]
            order_total_kobo=o.total_kobo, markup_kobo=markup, commission_kobo=commission,
            delivery_cut_kobo=cut, revenue_kobo=line.avdan,
        )

    @staticmethod
    def _pending_row(o: Order, vendor_name: str | None, at: datetime, rate: float) -> RevenueRow:
        # Vendor-priced orders will earn the markup, older orders the commission rate on the
        # total, and the delivery fee is split with the rider.
        if o.vendor_total_kobo is not None:
            markup, commission = o.total_kobo - o.vendor_total_kobo, 0
        else:
            markup, commission = 0, int(o.total_kobo * rate)
        cut = o.delivery_fee_kobo - o.rider_fee_kobo if o.rider_fee_kobo is not None else 0
        return RevenueRow(
            order_id=str(o.id), vendor_name=vendor_name, state="pending", at=at.isoformat(),
            order_total_kobo=o.total_kobo, markup_kobo=markup, commission_kobo=commission,
            delivery_cut_kobo=cut, revenue_kobo=markup + commission + cut,
        )

    @staticmethod
    def _today_lagos() -> date:
        return datetime.now(ZoneInfo(_LAGOS)).date()

    # ── GMV ───────────────────────────────────────────────────────────────────

    async def gmv(self, date_from: date | None, date_to: date | None) -> GmvBreakdown:
        """Value of every order that was actually paid for (not unpaid, cancelled or rejected),
        over a period of Lagos dates, or all time when none is given."""
        from services.admin.service import AdminService

        conds = [*AdminService._ordered_between(date_from, date_to), Order.status.notin_(NO_VALUE_STATUSES)]
        goods = func.coalesce(func.sum(Order.total_kobo), 0)

        total_orders, gmv, delivery = (await self.db.execute(
            select(func.count(), goods, func.coalesce(func.sum(Order.delivery_fee_kobo), 0)).where(*conds)
        )).one()

        day = func.date_trunc("day", func.timezone(_LAGOS, Order.created_at))
        by_day = (await self.db.execute(
            select(day, func.count(), goods).where(*conds).group_by(day).order_by(day.desc())
        )).all()
        by_vendor = (await self.db.execute(
            select(Order.vendor_id, Vendor.name, func.count(), goods)
            .join(Vendor, Vendor.id == Order.vendor_id)
            .where(*conds).group_by(Order.vendor_id, Vendor.name).order_by(goods.desc()).limit(50)
        )).all()
        by_status = (await self.db.execute(
            select(Order.status, func.count(), goods).where(*conds).group_by(Order.status).order_by(goods.desc())
        )).all()

        return GmvBreakdown(
            date_from=date_from.isoformat() if date_from else None,
            date_to=date_to.isoformat() if date_to else None,
            gmv_kobo=int(gmv), delivery_kobo=int(delivery), orders=int(total_orders),
            average_order_kobo=int(gmv) // int(total_orders) if total_orders else 0,
            by_day=[GmvPoint(day=d.date().isoformat(), orders=n, gmv_kobo=int(g)) for d, n, g in by_day],
            by_vendor=[GmvVendor(vendor_id=str(v), vendor_name=nm, orders=n, gmv_kobo=int(g)) for v, nm, n, g in by_vendor],
            by_status=[GmvStatus(status=s, orders=n, gmv_kobo=int(g)) for s, n, g in by_status],
        )


def _address_text(addr: dict) -> str | None:
    """A readable delivery address from whichever fields the order saved."""
    parts = [addr.get(k) for k in ("street", "city", "lga", "state") if addr.get(k)]
    if parts:
        return ", ".join(str(p) for p in parts)
    return addr.get("address") or addr.get("line1") or None
