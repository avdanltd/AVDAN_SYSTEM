"""Rules the admin web redesign relies on the server to enforce."""
import asyncio
import re
import uuid
from datetime import UTC, datetime

import pytest
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from core.exceptions import AppError, ValidationException
from core.security import create_access_token
from services.admin.drilldown import DrilldownService
from services.admin.service import AdminService
from services.analytics.audit import record_audit
from services.analytics.service import LAGOS, AnalyticsService, lagos_midnight_now
from services.auth.models import User
from services.dispute.models import Dispute
from services.dispute.service import DisputeService
from services.orders.models import Order, OrderEvent
from services.qa.models import AgentHub
from services.wallet.models import PayoutRequest, PayoutRequestEvent
from tests.conftest import TEST_DATABASE_URL, app_session_factory
from tests.services.test_admin_attention import run
from tests.services.test_finance import _world


def _staff(role: str) -> User:
    return User(role=role, email=f"{role}{uuid.uuid4().hex[:8]}@t.io", password_hash="x",
                name=f"The {role}", status="active")


def _commit_users(*roles: str) -> list[str]:
    async def _go() -> list[str]:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with app_session_factory(engine)() as db:
            users = [_staff(r) for r in roles]
            db.add_all(users)
            await db.commit()
        await engine.dispose()
        return [str(u.id) for u in users]

    return asyncio.run(_go())


def _auth(user_id: str, role: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user_id, role)}"}


def _admin_operations(client) -> list[tuple[str, str]]:  # type: ignore[no-untyped-def]
    ops = []
    for path, methods in client.app.openapi()["paths"].items():
        if path.startswith(("/admin", "/categories", "/dispatch/assign", "/dispatch/riders")):
            ops += [(m.upper(), re.sub(r"\{[^}]+\}", str(uuid.uuid4()), path)) for m in methods]
    return ops


def test_staff_cannot_suspend_or_ban_themselves(client) -> None:  # type: ignore[no-untyped-def]
    admin, other = _commit_users("super_admin", "super_admin")
    headers = _auth(admin, "super_admin")
    for status in ("suspended", "banned"):
        res = client.patch(f"/admin/users/{admin}/status", json={"status": status}, headers=headers)
        assert res.status_code == 400 and res.json()["error"]["code"] == "CANNOT_CHANGE_OWN_STATUS", res.text
    res = client.patch(f"/admin/users/{other}/status", json={"status": "suspended"}, headers=headers)
    assert res.status_code == 200


def test_payout_trail_names_the_actor(client) -> None:  # type: ignore[no-untyped-def]
    [admin] = _commit_users("super_admin")

    async def _request() -> str:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with app_session_factory(engine)() as db:
            _, _, _, vendor, _ = await _world(db)
            request = PayoutRequest(owner_type="vendor", owner_id=vendor.id, requested_by=vendor.user_id, requested_kobo=100, status="REJECTED")
            db.add(request)
            await db.flush()
            db.add(PayoutRequestEvent(payout_request_id=request.id, event="REJECTED", actor_id=uuid.UUID(admin),
                                      actor_role="admin"))
            await db.commit()
        await engine.dispose()
        return str(request.id)

    res = client.get(f"/admin/payouts/{asyncio.run(_request())}", headers=_auth(admin, "super_admin"))
    assert res.status_code == 200, res.text
    assert res.json()["events"][0]["actor_name"] == "The super_admin"


@pytest.mark.parametrize("updates", [
    {"commission_rate_percent": 101},
    {"eta_avg_speed_kmh": 4},
    {"delivery_fee_structure": {"road_factor": 3.5}},
    {"delivery_fee_structure": {"base_fee_kobo": 10.5}},
    {"min_order_kobo": "100"},
    {"delivery_promo": {"enabled": True, "percent": 61}},
    {"not_a_setting": 1},
])
def test_config_rejects_bad_values(updates: dict) -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        admin = _staff("super_admin")
        db.add(admin)
        await db.flush()
        with pytest.raises(ValidationException):
            await AnalyticsService(db).update_config(updates, str(admin.id))

    run(body)


def test_partial_fee_structure_keeps_the_other_parts() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        admin = _staff("super_admin")
        db.add(admin)
        await db.flush()
        config = await AnalyticsService(db).update_config(
            {"delivery_fee_structure": {"per_km_kobo": 12_000}}, str(admin.id))
        fees = config["delivery_fee_structure"]
        assert fees["per_km_kobo"] == 12_000 and "base_fee_kobo" in fees and "road_factor" in fees

    run(body)


def test_hub_and_override_validation(client) -> None:  # type: ignore[no-untyped-def]
    admin, rider = _commit_users("super_admin", "rider")
    headers = _auth(admin, "super_admin")
    for body in ({"name": " a "}, {"name": "Ikeja", "capacity": 0}):
        assert client.post("/admin/hubs", json=body, headers=headers).status_code == 422
    hub = client.post("/admin/hubs", json={"name": "Ikeja Hub"}, headers=headers).json()
    res = client.patch(f"/admin/users/{rider}/hub", json={"hub_id": hub["id"]}, headers=headers)
    assert res.status_code in (400, 422), res.text
    url = f"/admin/orders/{uuid.uuid4()}/status"
    assert client.patch(url, json={"status": "NONSENSE", "reason": "x"}, headers=headers).status_code in (400, 422)
    assert client.patch(url, json={"status": "PAID", "reason": "   "}, headers=headers).status_code == 422


def test_open_disputes_include_under_review() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, _, _, vendor, _ = await _world(db)
        order = Order(customer_id=cust.id, vendor_id=vendor.id, status="DISPUTED", total_kobo=1,
                      delivery_fee_kobo=0, delivery_address={})
        db.add(order)
        await db.flush()
        svc = DisputeService(db)
        _, before = await svc.list_all_disputes("open", 1, 100)
        for status in ("open", "under_review", "resolved"):
            db.add(Dispute(order_id=order.id, raised_by=cust.id, reason="r", description="d" * 10, status=status))
        await db.flush()
        rows, after = await svc.list_all_disputes("open", 1, 100)
        assert after == before + 2 and "resolved" not in {d.status for d in rows}

    run(body)


def test_hub_with_orders_in_progress_cannot_be_deleted() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, _, _, vendor, _ = await _world(db)
        hub = AgentHub(name="Busy", capacity=1)
        db.add(hub)
        await db.flush()
        order = Order(customer_id=cust.id, vendor_id=vendor.id, status="AT_HUB", hub_id=hub.id,
                      total_kobo=1, delivery_fee_kobo=0, delivery_address={})
        db.add(order)
        await db.flush()
        svc = AdminService(db)
        with pytest.raises(AppError):
            await svc.delete_hub(str(hub.id))
        order.status = "COMPLETED"
        await db.flush()
        await svc.delete_hub(str(hub.id))

    run(body)


def test_released_revenue_is_dated_by_release_on_the_lagos_calendar() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, _, _, vendor, rider = await _world(db)
        svc = AnalyticsService(db)
        overview = await svc.get_overview()
        week = await svc.get_order_volume(range_="7d")

        order = Order(customer_id=cust.id, vendor_id=vendor.id, rider_id=rider.id, status="COMPLETED",
                      total_kobo=1_000, vendor_total_kobo=900, delivery_fee_kobo=500, rider_fee_kobo=400,
                      delivery_address={})
        # Placed long ago, released just after Lagos midnight today (still "yesterday" in UTC).
        order.created_at = datetime(2020, 1, 1, tzinfo=UTC)
        db.add(order)
        await db.flush()
        released_at = lagos_midnight_now()
        db.add(OrderEvent(order_id=order.id, to_state="PAYMENT_RELEASED", actor_role="system",
                          created_at=released_at))
        await db.flush()

        after = await svc.get_overview()
        assert after["released_revenue_today_kobo"] == overview["released_revenue_today_kobo"] + 200
        now = await svc.get_order_volume(range_="7d")
        assert now["released_revenue_kobo"] == week["released_revenue_kobo"] + 200
        today = now["data"][-1]
        assert datetime.fromisoformat(today["period"]) == released_at.astimezone(LAGOS)
        assert today["released_revenue_kobo"] >= 200
        drill = await DrilldownService(db).revenue(released_at.date())
        assert drill.released_revenue_kobo == after["released_revenue_today_kobo"]

    run(body)
