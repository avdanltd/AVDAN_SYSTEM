"""Admin dashboard drill-downs: active-order filter, online riders and their live distances,
revenue per order, and the GMV breakdown."""
import uuid
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from services.admin.drilldown import DrilldownService, _address_text, haversine_m
from services.admin.service import AdminService
from services.auth.models import User
from services.dispatch.models import Rider
from services.orders.models import Order, OrderEvent
from services.payment.models import EscrowStatus, EscrowTransaction
from services.vendor.models import Vendor
from tests.services.test_admin_attention import run


async def _party(db, vendor_lat=6.5244, vendor_lng=3.3792):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    cust = User(role="customer", email=f"c{uid}@t.io", password_hash="x", name="Cust", status="active", phone="0801")
    vu = User(role="vendor", email=f"v{uid}@t.io", password_hash="x", name="V", status="active")
    ru = User(role="rider", email=f"r{uid}@t.io", password_hash="x", name="Rider One", status="active", phone="0802")
    db.add_all([cust, vu, ru])
    await db.flush()
    vendor = Vendor(user_id=vu.id, name=f"Shop{uid}", slug=f"s-{uid}", status="approved",
                    lat=Decimal(str(vendor_lat)), lng=Decimal(str(vendor_lng)))
    rider = Rider(user_id=ru.id, online=True, vehicle_type="bike", lat=Decimal("6.6"), lng=Decimal("3.4"))
    db.add_all([vendor, rider])
    await db.flush()
    return cust, vendor, rider


async def _order(db, cust, vendor, status, created, rider=None, address=None, **kw):  # type: ignore[no-untyped-def]
    o = Order(customer_id=cust.id, vendor_id=vendor.id, status=status, total_kobo=kw.pop("total", 1000),
              delivery_fee_kobo=500, delivery_address=address or {"street": "1 Test St", "city": "Ikeja"},
              rider_id=rider.id if rider else None, **kw)
    o.created_at = created
    db.add(o)
    await db.flush()
    return o


def test_haversine_known_distance() -> None:
    # Lagos Ikeja to Victoria Island is roughly 15 km as the crow flies.
    d = haversine_m((6.6018, 3.3515), (6.4281, 3.4219))
    assert 18_000 < d < 22_000
    assert haversine_m((6.5, 3.4), (6.5, 3.4)) == 0


def test_address_text_prefers_structured_fields() -> None:
    assert _address_text({"street": "1 A St", "city": "Ikeja", "state": "Lagos"}) == "1 A St, Ikeja, Lagos"
    assert _address_text({"address": "Somewhere"}) == "Somewhere"
    assert _address_text({}) is None


def test_active_filter_excludes_finished_orders() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, _ = await _party(db)
        base = datetime(2033, 3, 10, 12, 0, tzinfo=UTC)
        live = await _order(db, cust, vendor, "OUT_FOR_DELIVERY", base)
        await _order(db, cust, vendor, "COMPLETED", base)
        await _order(db, cust, vendor, "CANCELLED", base)
        orders, total = await AdminService(db).list_orders(
            None, str(vendor.id), None, 1, 50, active=True)
        assert total == 1 and [o.id for o in orders] == [live.id]

    run(body)


def test_online_riders_count_only_unfinished_assignments() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, rider = await _party(db)
        base = datetime(2033, 3, 10, 12, 0, tzinfo=UTC)
        await _order(db, cust, vendor, "OUT_FOR_DELIVERY", base, rider=rider)
        await _order(db, cust, vendor, "PICKED_UP", base, rider=rider)
        await _order(db, cust, vendor, "COMPLETED", base, rider=rider)
        rows = {r.id: r for r in await DrilldownService(db).online_riders()}
        mine = rows[str(rider.id)]
        assert mine.active_assignments == 2
        assert mine.name == "Rider One" and mine.phone == "0802" and mine.vehicle_type == "bike"

        rider.online = False
        await db.flush()
        assert str(rider.id) not in {r.id for r in await DrilldownService(db).online_riders()}

    run(body)


def test_rider_live_distances_fall_back_to_straight_line() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, rider = await _party(db)
        base = datetime(2033, 3, 10, 12, 0, tzinfo=UTC)
        await _order(db, cust, vendor, "OUT_FOR_DELIVERY", base, rider=rider,
                     address={"street": "9 Drop St", "city": "Ikeja", "lat": 6.62, "lng": 3.36})
        await _order(db, cust, vendor, "PREPARING", base, rider=rider)  # customer has no coordinates
        live = await DrilldownService(db).rider_live(str(rider.id))
        assert live.assignment_count == 2 and live.online
        with_coords = next(a for a in live.assignments if a.customer.lat is not None)
        assert with_coords.to_vendor and with_coords.to_vendor.method == "straight"
        assert with_coords.to_customer and with_coords.to_customer.distance_m > 0
        assert with_coords.customer.address == "9 Drop St, Ikeja"
        without = next(a for a in live.assignments if a.customer.lat is None)
        assert without.to_customer is None  # no coordinates: no made-up distance
        assert without.to_vendor is not None

    run(body)


def test_rider_live_unknown_rider_is_not_found() -> None:
    from core.exceptions import NotFoundException

    async def body(db):  # type: ignore[no-untyped-def]
        for bad in (str(uuid.uuid4()), "not-a-uuid"):
            try:
                await DrilldownService(db).rider_live(bad)
            except NotFoundException:
                continue
            raise AssertionError("expected NotFoundException")

    run(body)


def test_revenue_lists_released_for_the_day_and_pending_separately() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, _ = await _party(db)
        base = datetime(2034, 6, 5, 12, 0, tzinfo=UTC)
        released = await _order(db, cust, vendor, "COMPLETED", base, total=12_000,
                                vendor_total_kobo=10_000, rider_fee_kobo=400)
        held = await _order(db, cust, vendor, "PAID", base, total=5_000, vendor_total_kobo=4_000)
        other_day = await _order(db, cust, vendor, "COMPLETED", base, total=7_000, vendor_total_kobo=6_000)
        for order, status, when in (
            (released, EscrowStatus.RELEASED, base),
            (held, EscrowStatus.HELD, base),
            (other_day, EscrowStatus.RELEASED, base - timedelta(days=3)),
        ):
            esc = EscrowTransaction(order_id=order.id, provider="paystack", provider_ref=uuid.uuid4().hex,
                                    amount_kobo=order.total_kobo, status=status)
            db.add(esc)
            await db.flush()
            # The row's last change is irrelevant: the release event dates the revenue.
            esc.updated_at = base
            if status == EscrowStatus.RELEASED:
                db.add(OrderEvent(order_id=order.id, to_state="PAYMENT_RELEASED", actor_role="system",
                                  created_at=when))
        await db.flush()

        res = await DrilldownService(db).revenue(date(2034, 6, 5))
        mine = {r.order_id: r for r in res.rows if r.order_id in {str(released.id), str(held.id), str(other_day.id)}}
        assert set(mine) == {str(released.id), str(held.id)}  # the other day's release is not on this day
        # markup 2,000 + the 100 of the 500 delivery fee the rider does not get
        assert mine[str(released.id)].state == "released" and mine[str(released.id)].revenue_kobo == 2_000 + 100
        assert mine[str(held.id)].state == "pending" and mine[str(held.id)].markup_kobo == 1_000

    run(body)


def test_gmv_counts_paid_orders_and_splits_them() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, _ = await _party(db)
        base = datetime(2035, 1, 8, 12, 0, tzinfo=UTC)
        await _order(db, cust, vendor, "COMPLETED", base, total=3_000)
        await _order(db, cust, vendor, "PAID", base + timedelta(days=1), total=2_000)
        await _order(db, cust, vendor, "PENDING", base, total=99_000)  # unpaid: not GMV
        await _order(db, cust, vendor, "CANCELLED", base, total=88_000)  # cancelled: not GMV
        await _order(db, cust, vendor, "COMPLETED", base + timedelta(days=30), total=77_000)  # outside range

        res = await DrilldownService(db).gmv(date(2035, 1, 8), date(2035, 1, 12))
        assert res.gmv_kobo == 5_000 and res.orders == 2 and res.delivery_kobo == 1_000
        assert res.average_order_kobo == 2_500
        assert [(p.day, p.gmv_kobo) for p in res.by_day] == [("2035-01-09", 2_000), ("2035-01-08", 3_000)]
        assert res.by_vendor[0].vendor_id == str(vendor.id) and res.by_vendor[0].gmv_kobo == 5_000
        assert {s.status: s.gmv_kobo for s in res.by_status} == {"COMPLETED": 3_000, "PAID": 2_000}

    run(body)
