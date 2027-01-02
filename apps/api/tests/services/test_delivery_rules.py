"""Logistics rules: two new order states, a note for every delivery problem, proof before an order
counts as delivered, a record of who a delivery was taken from, and alerts to the right people."""
import asyncio
import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from core.exceptions import AppError
from services.auth.models import User
from services.dispatch.models import Rider
from services.notification.models import Notification
from services.orders.models import Order
from services.orders.state_machine import OrderStatus, validate_transition
from services.vendor.models import Vendor
from tests.conftest import TEST_DATABASE_URL, app_session_factory
from tests.services.test_admin_api_gaps import _auth, _commit_users


def test_the_two_new_states_fit_into_the_journey() -> None:
    validate_transition(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.RESCHEDULED, "rider")
    validate_transition(OrderStatus.RESCHEDULED, OrderStatus.OUT_FOR_DELIVERY, "rider")
    validate_transition(OrderStatus.RESCHEDULED, OrderStatus.RETURNED, "agent")
    validate_transition(OrderStatus.FAILED_DELIVERY, OrderStatus.RETURNED, "rider")
    for to in (OrderStatus.DELIVERED, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.RESCHEDULED):
        with pytest.raises(AppError):
            validate_transition(OrderStatus.RETURNED, to, "rider")  # nothing leaves RETURNED
    with pytest.raises(AppError):
        validate_transition(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.RESCHEDULED, "customer")


def _commit_order(status: str, code: str | None = "4321", rider: bool = False) -> tuple[str, list[str]]:
    """A committed order (and any rider ids made), so the HTTP routes can see it."""
    out: list[str] = []
    riders: list[str] = []

    async def go() -> None:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with app_session_factory(engine)() as db:
            uid = uuid.uuid4().hex[:8]
            owner = User(role="vendor", email=f"v{uid}@t.io", password_hash="x", name="Owner", status="active")
            cust = User(role="customer", email=f"c{uid}@t.io", password_hash="x", name="Cust", status="active")
            db.add_all([owner, cust])
            await db.flush()
            v = Vendor(user_id=owner.id, name=f"Shop {uid}", slug=f"s-{uid}", status="active")
            db.add(v)
            await db.flush()
            order = Order(customer_id=cust.id, vendor_id=v.id, status=status, total_kobo=1000, delivery_fee_kobo=0,
                          delivery_address={"street": "s"}, delivery_code=code)
            if rider:
                for name in ("First Rider", "Second Rider"):
                    ru = User(role="rider", email=f"r{uuid.uuid4().hex[:8]}@t.io", password_hash="x", name=name, status="active")
                    db.add(ru)
                    await db.flush()
                    r = Rider(user_id=ru.id, online=True)
                    db.add(r)
                    await db.flush()
                    riders.append(str(r.id))
                order.rider_id = uuid.UUID(riders[0])
            db.add(order)
            await db.flush()
            out.append(str(order.id))
            await db.commit()
        await engine.dispose()

    asyncio.run(go())
    return out[0], riders


def _notified(user_ids: list[str], type_: str) -> list[int]:
    async def go() -> list[int]:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with app_session_factory(engine)() as db:
            res = []
            for uid in user_ids:
                rows = (await db.execute(select(Notification).where(
                    Notification.user_id == uuid.UUID(uid), Notification.type == type_))).scalars().all()
                res.append(len(rows))
        await engine.dispose()
        return res

    return asyncio.run(go())


def test_a_delivery_problem_needs_a_note_and_alerts_super_admin_and_customer_service(client) -> None:  # type: ignore[no-untyped-def]
    boss, cs, logi, sales = _commit_users("super_admin", "customer_service", "logistics", "sales")
    oid, _ = _commit_order(OrderStatus.OUT_FOR_DELIVERY)
    mine = _auth(logi, "logistics")
    url = f"/admin/orders/{oid}/status"

    assert client.patch(url, json={"status": "RESCHEDULED"}, headers=mine).status_code == 422
    assert client.patch(url, json={"status": "RESCHEDULED", "reason": " "}, headers=mine).status_code == 422
    ok = client.patch(url, json={"status": "RESCHEDULED", "reason": "Customer not home, try Friday"}, headers=mine)
    assert ok.status_code == 200 and ok.json()["status"] == "RESCHEDULED"

    assert _notified([boss, cs, sales, logi], "delivery_issue") == [1, 1, 0, 0]
    log = client.get("/admin/audit-log?search=try Friday", headers=_auth(boss, "super_admin")).json()["items"][0]
    assert log["actor_name"] == "The logistics" and log["before"] == {"status": "OUT_FOR_DELIVERY"}

    back = client.patch(url, json={"status": "OUT_FOR_DELIVERY", "reason": "Out again"}, headers=mine)
    assert back.status_code == 200
    ret = client.patch(url, json={"status": "RETURNED", "reason": "Damaged, sent back to vendor"}, headers=mine)
    assert ret.status_code == 200 and ret.json()["status"] == "RETURNED"


def test_delivered_needs_proof(client) -> None:  # type: ignore[no-untyped-def]
    [logi] = _commit_users("logistics")
    mine = _auth(logi, "logistics")

    oid, _ = _commit_order(OrderStatus.OUT_FOR_DELIVERY, code="4321")
    url = f"/admin/orders/{oid}/status"
    base = {"status": "DELIVERED", "reason": "Handed over"}
    assert client.patch(url, json=base, headers=mine).status_code == 400                                   # no proof
    assert client.patch(url, json={**base, "delivery_code": "0000"}, headers=mine).status_code == 400     # wrong code
    assert client.patch(url, json={**base, "proof_url": "http://x.io/a.jpg"}, headers=mine).status_code == 422  # not https
    ok = client.patch(url, json={**base, "delivery_code": "4321"}, headers=mine)
    assert ok.status_code == 200
    assert ok.json()["status"] == "PAYMENT_RELEASE_PENDING"  # the hold before payment starts, as for a rider

    # A photo or signature does it too, and is the only way for an order with no code.
    oid2, _ = _commit_order(OrderStatus.OUT_FOR_DELIVERY, code=None)
    url2 = f"/admin/orders/{oid2}/status"
    assert client.patch(url2, json={**base, "delivery_code": "1234"}, headers=mine).status_code == 400
    photo = client.patch(url2, json={**base, "proof_url": "https://files.avdanstore.com/proof/a.jpg"}, headers=mine)
    assert photo.status_code == 200


def test_giving_a_delivery_to_another_rider_records_who_and_why(client) -> None:  # type: ignore[no-untyped-def]
    boss, logi = _commit_users("super_admin", "logistics")
    oid, riders = _commit_order(OrderStatus.READY_FOR_PICKUP, rider=True)
    mine = _auth(logi, "logistics")
    url = f"/dispatch/assign/{oid}"

    assert client.post(url, json={"rider_id": riders[1], "reassign": True}, headers=mine).status_code == 400
    done = client.post(url, json={"rider_id": riders[1], "reassign": True, "reason": "First rider's bike broke down"}, headers=mine)
    assert done.status_code == 200

    log = client.get("/admin/audit-log?search=bike broke", headers=_auth(boss, "super_admin")).json()["items"][0]
    assert log["action"] == "dispatch.reassign"
    assert log["before"]["rider"]["name"] == "First Rider"
    assert log["metadata"]["rider"]["name"] == "Second Rider"
