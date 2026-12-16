"""What a rider is sent about an order: the customer's address only on the delivery leg, and the
job stays in the active list while the hub inspects it."""
import uuid

import pytest

from services.dispatch.models import Rider
from services.dispatch.router import get_my_order, get_my_order_history, get_my_orders
from services.orders.models import Order, OrderEvent
from services.orders.state_machine import OrderStatus
from services.vendor.models import Vendor
from tests.services.test_admin_attention import run
from tests.services.test_security_followups import FakeRedis, _user

ADDRESS = {"street": "7 Alishiba St", "city": "Ota", "state": "Ogun", "phone": "+2348000000000"}


async def _rider_order(db, status, went_out):  # type: ignore[no-untyped-def]
    user = await _user(db, role="rider")
    rider = Rider(user_id=user.id)
    db.add(rider)
    await db.flush()
    owner = await _user(db, role="vendor")
    vendor = Vendor(user_id=owner.id, name="V", slug=f"v-{uuid.uuid4().hex[:8]}", status="active")
    db.add(vendor)
    await db.flush()
    order = Order(
        customer_id=(await _user(db)).id, vendor_id=vendor.id, rider_id=rider.id, status=status,
        total_kobo=1000, delivery_fee_kobo=500, delivery_address=ADDRESS,
    )
    db.add(order)
    await db.flush()
    if went_out:
        db.add(OrderEvent(order_id=order.id, to_state=OrderStatus.OUT_FOR_DELIVERY, actor_role="rider"))
        await db.flush()
    return type("Current", (), {"user_id": str(user.id)})(), str(order.id)


@pytest.mark.parametrize(
    ("status", "went_out", "revealed"),
    [
        (OrderStatus.READY_FOR_PICKUP, False, False),
        (OrderStatus.QA_PASSED, False, False),
        (OrderStatus.CANCELLED, False, False),
        (OrderStatus.DISPUTED, False, False),
        (OrderStatus.REFUND_INITIATED, False, False),
        ("REFUNDED", False, False),
        (OrderStatus.OUT_FOR_DELIVERY, False, True),
        (OrderStatus.OUT_FOR_DELIVERY, True, True),
        (OrderStatus.DISPUTED, True, True),
        (OrderStatus.PAYMENT_RELEASE_PENDING, True, True),
        # Sent back to the hub by an admin after it had gone out.
        (OrderStatus.QA_IN_PROGRESS, True, False),
    ],
)
def test_customer_details_only_on_the_delivery_leg(status: str, went_out: bool, revealed: bool) -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        rider, order_id = await _rider_order(db, status, went_out)
        resp = await get_my_order(order_id, current_user=rider, db=db, redis=FakeRedis())
        assert resp.delivery_address == (ADDRESS if revealed else {})
        for listed in (
            await get_my_orders(current_user=rider, db=db, redis=FakeRedis()),
            await get_my_order_history(limit=50, offset=0, current_user=rider, db=db, redis=FakeRedis()),
        ):
            assert all(o.delivery_address == resp.delivery_address for o in listed)

    run(body)


@pytest.mark.parametrize(
    "status",
    [OrderStatus.QA_IN_PROGRESS, OrderStatus.QA_FAILED, OrderStatus.VENDOR_REMEDIATION],
)
def test_orders_under_inspection_stay_in_the_active_list(status: str) -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        rider, order_id = await _rider_order(db, status, went_out=False)
        active = await get_my_orders(current_user=rider, db=db, redis=FakeRedis())
        assert [o.id for o in active] == [order_id]
        assert active[0].delivery_address == {}

    run(body)
