"""One cart across stores: one Paystack payment, an escrow row and a PAID transition per order."""
import uuid

from services.auth.models import User
from services.orders.models import Order
from services.orders.state_machine import OrderStatus
from services.payment.models import EscrowStatus, EscrowTransaction
from services.payment.providers.base import ChargeResult
from services.payment.service import PaymentService
from services.vendor.models import Vendor
from tests.services.test_admin_attention import run


class _FakePaystack:
    def __init__(self) -> None:
        self.charges: list[int] = []

    async def initiate_charge(self, order_id, amount_kobo, email, callback_url="", reference_suffix=None):  # type: ignore[no-untyped-def]
        self.charges.append(amount_kobo)
        ref = f"avdan-{order_id}" + (f"-{reference_suffix}" if reference_suffix else "")
        return ChargeResult(payment_url=f"https://pay.test/{ref}", reference=ref)


async def _two_orders(db):  # type: ignore[no-untyped-def]
    uid = uuid.uuid4().hex[:8]
    cust = User(role="customer", email=f"c{uid}@t.io", password_hash="x", name="C", status="active")
    db.add(cust)
    await db.flush()
    orders = []
    for n, (total, fee) in enumerate([(1000, 300), (2500, 400)]):
        vu = User(role="vendor", email=f"v{n}{uid}@t.io", password_hash="x", name="V", status="active")
        db.add(vu)
        await db.flush()
        vendor = Vendor(user_id=vu.id, name=f"S{n}{uid}", slug=f"s{n}-{uid}", status="active")
        db.add(vendor)
        await db.flush()
        o = Order(customer_id=cust.id, vendor_id=vendor.id, status=OrderStatus.PENDING,
                  total_kobo=total, delivery_fee_kobo=fee, delivery_address={"street": "s"})
        db.add(o)
        orders.append(o)
    await db.flush()
    return cust, orders


def test_group_payment_charges_the_sum_once_and_settles_every_order(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    fake = _FakePaystack()
    monkeypatch.setattr("services.payment.service.get_provider", lambda name: fake)

    async def body(db):  # type: ignore[no-untyped-def]
        cust, (a, b) = await _two_orders(db)
        svc = PaymentService(db)
        _, ref, escrow_ids = await svc.initiate_group_payment([str(a.id), str(b.id)], str(cust.id))
        assert fake.charges == [1300 + 2900] and len(escrow_ids) == 2

        # A paid amount that isn't the sum is refused, and nothing changes.
        await svc.handle_charge_success(ref, {"data": {"amount": 1300}})
        await db.flush()
        assert a.status == OrderStatus.PENDING

        await svc.handle_charge_success(ref, {"data": {"amount": 4200}})
        await db.flush()
        assert a.status == OrderStatus.PAID and b.status == OrderStatus.PAID
        rows = (await db.execute(EscrowTransaction.__table__.select().where(EscrowTransaction.provider_ref == ref))).all()
        assert sorted(r.amount_kobo for r in rows) == [1300, 2900]
        assert all(r.status == EscrowStatus.HELD for r in rows)

        # Idempotent: the webhook arriving again changes nothing.
        await svc.handle_charge_success(ref, {"data": {"amount": 4200}})
    run(body)


def test_group_payment_refunds_only_the_order_that_can_no_longer_be_paid(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    fake = _FakePaystack()
    monkeypatch.setattr("services.payment.service.get_provider", lambda name: fake)
    monkeypatch.setattr("workers.tasks.escrow.refund_duplicate_payment.apply_async", lambda *a, **k: None)

    async def body(db):  # type: ignore[no-untyped-def]
        cust, (a, b) = await _two_orders(db)
        svc = PaymentService(db)
        _, ref, _ = await svc.initiate_group_payment([str(a.id), str(b.id)], str(cust.id))
        b.status = OrderStatus.CANCELLED  # e.g. it expired before the payment landed
        await db.flush()
        await svc.handle_charge_success(ref, {"data": {"amount": 4200}})
        await db.flush()
        assert a.status == OrderStatus.PAID and b.status == OrderStatus.CANCELLED
        rows = {str(r.order_id): r.status for r in (await db.execute(
            EscrowTransaction.__table__.select().where(EscrowTransaction.provider_ref == ref)
        )).all()}
        assert rows[str(a.id)] == EscrowStatus.HELD and rows[str(b.id)] == EscrowStatus.DUPLICATE
    run(body)
