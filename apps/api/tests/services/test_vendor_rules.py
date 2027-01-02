"""Vendor rules for Sales and Super Admin: a note for every decision, a soft delete that is blocked
while money or orders are still open, restore by Super Admin only, and a Super Admin alert."""
import asyncio
import uuid

from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from core.exceptions import ConflictException
from services.admin.service import AdminService
from services.auth.models import User
from services.orders.models import Order
from services.orders.state_machine import OrderStatus
from services.payment.models import EscrowStatus, EscrowTransaction
from services.vendor.models import Vendor
from services.wallet.models import (
    PayoutRequest,
    PayoutStatus,
    WalletEntry,
    WalletEntryKind,
    WalletOwner,
)
from tests.conftest import TEST_DATABASE_URL, app_session_factory
from tests.services.test_admin_api_gaps import _auth, _commit_users
from tests.services.test_admin_attention import run


async def _shop(db, status="active"):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    owner = User(role="vendor", email=f"v{uid}@t.io", password_hash="x", name="Owner", status="active")
    cust = User(role="customer", email=f"c{uid}@t.io", password_hash="x", name="Cust", status="active")
    db.add_all([owner, cust])
    await db.flush()
    v = Vendor(user_id=owner.id, name=f"Shop {uid}", slug=f"shop-{uid}", status=status)
    db.add(v)
    await db.flush()
    return v, cust, owner


async def _order(db, vendor, cust, status):  # type: ignore[no-untyped-def]
    o = Order(customer_id=cust.id, vendor_id=vendor.id, status=status, total_kobo=1000, delivery_fee_kobo=0,
              delivery_address={"street": "s"})
    db.add(o)
    await db.flush()
    return o


def _blockers(setup) -> list[str]:  # type: ignore[no-untyped-def]
    out: list[str] = []

    async def body(db):  # type: ignore[no-untyped-def]
        v, cust, owner = await _shop(db)
        await setup(db, v, cust, owner)
        out.extend(await AdminService(db).vendor_delete_blockers(v))
    run(body)
    return out


def test_a_clean_vendor_can_be_deleted_and_restored() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        v, cust, _ = await _shop(db)
        await _order(db, v, cust, OrderStatus.COMPLETED)
        svc = AdminService(db)
        vendor, before = await svc.delete_vendor(str(v.id))
        assert before == "active" and vendor.status == "deleted" and vendor.deleted_at is not None

        await db.flush()
        listed = [x.id for x in (await svc.list_vendors(None, 1, 500))[0]]
        assert v.id not in listed  # hidden from the normal list
        assert v.id in [x.id for x in (await svc.list_vendors("deleted", 1, 500))[0]]

        back = await svc.restore_vendor(str(v.id))
        assert back.status == "suspended" and back.deleted_at is None  # nothing goes live by itself
    run(body)


def test_orders_still_moving_block_a_delete() -> None:
    async def setup(db, v, cust, _):  # type: ignore[no-untyped-def]
        await _order(db, v, cust, OrderStatus.PREPARING)
    assert _blockers(setup) == ["1 order still in progress"]


def test_finished_and_unpaid_orders_do_not_block() -> None:
    async def setup(db, v, cust, _):  # type: ignore[no-untyped-def]
        for s in (OrderStatus.PENDING, OrderStatus.CANCELLED, OrderStatus.COMPLETED):
            await _order(db, v, cust, s)
    assert _blockers(setup) == []


def test_money_in_escrow_blocks_a_delete() -> None:
    async def setup(db, v, cust, _):  # type: ignore[no-untyped-def]
        o = await _order(db, v, cust, OrderStatus.CANCELLED)
        db.add(EscrowTransaction(order_id=o.id, provider="paystack", provider_ref=uuid.uuid4().hex,
                                 amount_kobo=5000, status=EscrowStatus.HELD))
        await db.flush()
    assert _blockers(setup) == ["money held in escrow"]


def test_an_unpaid_payout_or_unwithdrawn_earnings_block_a_delete() -> None:
    async def waiting(db, v, cust, owner):  # type: ignore[no-untyped-def]
        db.add(PayoutRequest(owner_type=WalletOwner.VENDOR, owner_id=v.id, requested_by=owner.id,
                             requested_kobo=1000, status=PayoutStatus.REQUESTED))
        await db.flush()

    async def earnings(db, v, cust, owner):  # type: ignore[no-untyped-def]
        db.add(WalletEntry(owner_type=WalletOwner.VENDOR, owner_id=v.id, kind=WalletEntryKind.ORDER_CREDIT, amount_kobo=2500))
        await db.flush()

    assert _blockers(waiting) == ["an unpaid payout or earnings not yet withdrawn"]
    assert _blockers(earnings) == ["an unpaid payout or earnings not yet withdrawn"]


def test_a_blocked_delete_says_why_and_changes_nothing() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        v, cust, _ = await _shop(db)
        await _order(db, v, cust, OrderStatus.OUT_FOR_DELIVERY)
        try:
            await AdminService(db).delete_vendor(str(v.id))
        except ConflictException as e:
            assert "still in progress" in e.message
        else:
            raise AssertionError("should have been blocked")
        assert v.status == "active" and v.deleted_at is None
    run(body)


def _commit_shop() -> str:
    box: list[str] = []

    async def go() -> None:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with app_session_factory(engine)() as db:
            v, _, _ = await _shop(db, status="pending")
            box.append(str(v.id))
            await db.commit()
        await engine.dispose()

    asyncio.run(go())
    return box[0]


def test_every_decision_needs_a_note_and_is_logged_and_flagged(client) -> None:  # type: ignore[no-untyped-def]
    boss, sales = _commit_users("super_admin", "sales")
    vid = _commit_shop()
    mine, theirs = _auth(sales, "sales"), _auth(boss, "super_admin")

    for body in ({"status": "active"}, {"status": "active", "reason": " "}):
        assert client.patch(f"/admin/vendors/{vid}/status", json=body, headers=mine).status_code == 422
    assert client.request("DELETE", f"/admin/vendors/{vid}", json={}, headers=mine).status_code == 422

    ok = client.patch(f"/admin/vendors/{vid}/status", json={"status": "active", "reason": "Documents checked"}, headers=mine)
    assert ok.status_code == 200 and ok.json()["status"] == "active"
    assert client.request("DELETE", f"/admin/vendors/{vid}", json={"reason": "Closed down"}, headers=mine).json()["status"] == "deleted"

    log = client.get("/admin/audit-log?search=Closed down", headers=theirs).json()["items"][0]
    assert log["action"] == "vendor.delete" and log["reason"] == "Closed down" and log["actor_name"] == "The sales"
    assert client.get("/admin/audit-log?search=Documents checked", headers=theirs).json()["total"] == 1

    # Nothing can change a deleted vendor until a Super Admin restores it, and only they can.
    assert client.patch(f"/admin/vendors/{vid}/status", json={"status": "active", "reason": "Oops"}, headers=mine).status_code == 409
    assert client.post(f"/admin/vendors/{vid}/restore", json={"reason": "Mistake"}, headers=mine).status_code == 403
    back = client.post(f"/admin/vendors/{vid}/restore", json={"reason": "Deleted by mistake"}, headers=theirs)
    assert back.status_code == 200 and back.json()["status"] == "suspended"


def test_only_sales_and_super_admin_can_decide_and_only_super_admin_restores(client) -> None:  # type: ignore[no-untyped-def]
    finance, logistics, cs, marketing = _commit_users("finance", "logistics", "customer_service", "marketing")
    vid = _commit_shop()
    for uid, role in ((finance, "finance"), (logistics, "logistics"), (cs, "customer_service"), (marketing, "marketing")):
        h = _auth(uid, role)
        assert client.patch(f"/admin/vendors/{vid}/status", json={"status": "active", "reason": "Because"}, headers=h).status_code == 403
        assert client.request("DELETE", f"/admin/vendors/{vid}", json={"reason": "Because"}, headers=h).status_code == 403
        assert client.post(f"/admin/vendors/{vid}/restore", json={"reason": "Because"}, headers=h).status_code == 403
