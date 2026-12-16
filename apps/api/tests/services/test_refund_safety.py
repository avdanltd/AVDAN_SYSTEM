"""
A customer is refunded at most once, whatever fails: the database commit, the answer from Paystack,
or the process. Paystack is faked; its `ledger` is the money that would really have moved.

Every `_request` is one request or task: its own session, committed at the end, like the app.
"""
import asyncio
import json
import uuid
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from sqlalchemy import event, select, update
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from core.exceptions import AppError
from services.dispute.models import Dispute
from services.dispute.schemas import ResolveDisputeRequest
from services.dispute.service import DisputeService
from services.orders.models import Order
from services.payment.models import EscrowStatus, EscrowTransaction, RefundIntent
from services.payment.providers.base import RefundRecord, RefundResult
from services.payment.providers.paystack import PaystackProvider
from services.payment.service import PaymentService
from tests.conftest import TEST_DATABASE_URL, app_session_factory
from tests.services.test_wallet import _seed


class Paystack:
    def __init__(self) -> None:
        self.ledger: list[tuple[str, RefundRecord]] = []
        self.posts = 0
        self.mode = "ok"  # ok | refuse | timeout_after | timeout_before | lookup_down

    async def refund(self, ref: str, amount: int, note: str) -> RefundResult:
        self.posts += 1
        if self.mode == "refuse":
            raise AppError(502, "REFUND_FAILED", "no")
        if self.mode == "timeout_before":
            raise httpx.ReadTimeout("slow")
        record = self.add(ref, amount, note)
        if self.mode == "timeout_after":
            raise httpx.ReadTimeout("slow")
        return RefundResult(refund_ref=record.refund_ref, success=True)

    async def list_refunds(self, ref: str) -> list[RefundRecord]:
        if self.mode == "lookup_down":
            raise AppError(502, "REFUND_LOOKUP_FAILED", "down")
        return [r for of, r in self.ledger if of == ref]

    def add(self, ref: str, amount: int, note: str) -> RefundRecord:
        record = RefundRecord(uuid.uuid4().hex, amount, "pending", note)
        self.ledger.append((ref, record))
        return record

    @property
    def refunded(self) -> list[int]:
        return [r.amount_kobo for _, r in self.ledger]


@pytest.fixture
def paystack(monkeypatch):  # type: ignore[no-untyped-def]
    fake = Paystack()
    monkeypatch.setattr("services.payment.service.get_provider", lambda _n: fake)
    monkeypatch.setattr("workers.tasks.escrow.refund_rejected_order.apply_async", lambda *a, **k: None)
    return fake


def run(body) -> None:  # type: ignore[no-untyped-def]
    async def _go() -> None:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        try:
            await body(app_session_factory(engine))
        finally:
            await engine.dispose()

    asyncio.run(_go())


class CommitLost(Exception):
    pass


async def _request(factory, work, *, lose_commit: bool = False):  # type: ignore[no-untyped-def]
    async with factory() as db:
        result = await work(db)
        if lose_commit:
            raise CommitLost  # closing the session rolls everything back
        await db.commit()
        return result


async def _order(factory, status: str = "VENDOR_REJECTED", escrow_status: str = EscrowStatus.HELD):  # type: ignore[no-untyped-def]
    async def work(db):  # type: ignore[no-untyped-def]
        s = await _seed(db)
        s.order.status = status
        escrow = EscrowTransaction(order_id=s.order.id, provider="paystack", provider_ref=uuid.uuid4().hex,
                                   amount_kobo=1_080_000, status=escrow_status)
        dispute = Dispute(order_id=s.order.id, raised_by=s.order.customer_id, reason="r",
                          description="d" * 10, status="open")
        db.add_all([escrow, dispute])
        await db.flush()
        return str(s.order.id), escrow, str(dispute.id), str(s.admin.id)

    return await _request(factory, work)


def _refund(order_id: str, admin_id: str, amount: int = 1_080_000):  # type: ignore[no-untyped-def]
    return lambda db: PaymentService(db).process_refund(order_id, amount, admin_id, "why")


def _resolve(dispute_id: str, admin_id: str, resolution: str):  # type: ignore[no-untyped-def]
    split = {"vendor_amount_kobo": 600_000, "refund_amount_kobo": 300_000} if resolution == "split" else {}
    data = ResolveDisputeRequest(resolution=resolution, notes="n", **split)
    return lambda db: DisputeService(db).resolve_dispute(dispute_id, admin_id, data)


async def _state(factory, order_id: str) -> tuple[str, str, int | None, RefundIntent | None]:  # type: ignore[no-untyped-def]
    async with factory() as db:
        order = await db.get(Order, uuid.UUID(order_id))
        escrow = (await db.execute(select(EscrowTransaction).where(EscrowTransaction.order_id == order.id))).scalar_one()
        intent = (await db.execute(select(RefundIntent).where(RefundIntent.order_id == order.id))).scalar_one_or_none()
        return order.status, escrow.status, escrow.refunded_amount_kobo, intent


async def _age(factory, order_id: str) -> None:  # type: ignore[no-untyped-def]
    await _request(factory, lambda db: db.execute(
        update(RefundIntent).where(RefundIntent.order_id == uuid.UUID(order_id))
        .values(attempted_at=datetime.now(UTC) - timedelta(hours=1))))


async def _refused(factory, work, code: str) -> None:  # type: ignore[no-untyped-def]
    with pytest.raises(AppError) as err:
        await _request(factory, work)
    assert err.value.code == code


def test_lost_commit_then_retry_refunds_once(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, _, admin = await _order(factory)
        with pytest.raises(CommitLost):
            await _request(factory, _refund(order_id, admin), lose_commit=True)
        status, escrow, amount, intent = await _state(factory, order_id)
        assert (status, escrow, amount, intent.status) == ("VENDOR_REJECTED", "HELD", None, "SUCCEEDED")

        await _refused(factory, _refund(order_id, admin, 500_000), "REFUND_ALREADY_SENT")
        await _request(factory, _refund(order_id, admin))
        assert paystack.posts == 1 and paystack.refunded == [1_080_000]
        assert (await _state(factory, order_id))[:3] == ("REFUND_INITIATED", "REFUNDED", 1_080_000)

    run(body)


@pytest.mark.parametrize("resolution,amount", [("refund_to_customer", 1_080_000), ("split", 300_000)])
def test_lost_commit_on_a_dispute_refunds_once(paystack, resolution: str, amount: int) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, dispute, admin = await _order(factory, "DISPUTED")
        with pytest.raises(CommitLost):
            await _request(factory, _resolve(dispute, admin, resolution), lose_commit=True)
        # The money has gone to the customer, so it cannot also go to the vendor.
        await _refused(factory, _resolve(dispute, admin, "release_to_vendor"), "REFUND_ALREADY_SENT")
        await _request(factory, _resolve(dispute, admin, resolution))
        assert paystack.posts == 1 and paystack.refunded == [amount]
        assert (await _state(factory, order_id))[2] == amount

    run(body)


def test_timeout_after_paystack_accepted_is_reconciled_not_resent(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, _, admin = await _order(factory)
        paystack.mode = "timeout_after"
        await _refused(factory, _refund(order_id, admin), "REFUND_OUTCOME_UNKNOWN")
        status, escrow, _, intent = await _state(factory, order_id)
        assert (status, escrow, intent.status) == ("VENDOR_REJECTED", "HELD", "UNKNOWN")
        paystack.mode = "ok"
        await _request(factory, _refund(order_id, admin))
        assert paystack.posts == 1 and paystack.refunded == [1_080_000]
        assert (await _state(factory, order_id))[1] == "REFUNDED"

    run(body)


def test_timeout_before_paystack_accepted_waits_then_resends_once(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, _, admin = await _order(factory)
        paystack.mode = "timeout_before"
        await _refused(factory, _refund(order_id, admin), "REFUND_OUTCOME_UNKNOWN")
        paystack.mode = "ok"
        await _refused(factory, _refund(order_id, admin), "REFUND_OUTCOME_UNKNOWN")  # too soon to know
        assert paystack.posts == 1
        await _age(factory, order_id)
        await _request(factory, _refund(order_id, admin))
        assert paystack.posts == 2 and paystack.refunded == [1_080_000]
        assert (await _state(factory, order_id))[3].attempts == 2

    run(body)


def test_refusal_changes_nothing_and_can_be_retried_at_once(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, _, admin = await _order(factory)
        paystack.mode = "refuse"
        await _refused(factory, _refund(order_id, admin), "REFUND_FAILED")
        status, escrow, _, intent = await _state(factory, order_id)
        assert (status, escrow, intent.status) == ("VENDOR_REJECTED", "HELD", "FAILED")
        paystack.mode = "ok"
        await _request(factory, _refund(order_id, admin))
        assert paystack.refunded == [1_080_000]

    run(body)


def test_nothing_is_sent_when_paystack_cannot_be_asked(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, _, admin = await _order(factory)
        paystack.mode = "lookup_down"
        await _refused(factory, _refund(order_id, admin), "REFUND_LOOKUP_FAILED")
        assert paystack.posts == 0 and (await _state(factory, order_id))[3] is None

    run(body)


def test_crash_while_sending_is_reconciled(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, escrow, _, admin = await _order(factory)

        async def crashed(db):  # type: ignore[no-untyped-def]
            db.add(RefundIntent(escrow_id=escrow.id, order_id=escrow.order_id, provider="paystack",
                                provider_ref=escrow.provider_ref, amount_kobo=1_080_000, status="SENDING",
                                attempts=1, attempted_at=datetime.now(UTC)))

        await _request(factory, crashed)
        paystack.add(escrow.provider_ref, 1_080_000, f"avdan-refund:{escrow.id}")
        await _request(factory, _refund(order_id, admin))
        assert paystack.posts == 0 and (await _state(factory, order_id))[1] == "REFUNDED"

    run(body)


def test_a_refund_made_by_hand_is_not_sent_again(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, escrow, _, admin = await _order(factory)
        paystack.add(escrow.provider_ref, 1_080_000, "Refund by support")
        await _request(factory, _refund(order_id, admin))
        assert paystack.posts == 0 and (await _state(factory, order_id))[1] == "REFUNDED"

    run(body)


def test_release_is_possible_once_paystack_shows_the_refund_never_arrived(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, dispute, admin = await _order(factory, "DISPUTED")
        paystack.mode = "timeout_before"
        await _refused(factory, _resolve(dispute, admin, "refund_to_customer"), "REFUND_OUTCOME_UNKNOWN")
        paystack.mode = "ok"
        await _refused(factory, _resolve(dispute, admin, "release_to_vendor"), "REFUND_ALREADY_SENT")
        await _age(factory, order_id)
        await _request(factory, _resolve(dispute, admin, "release_to_vendor"))
        status, escrow, _, intent = await _state(factory, order_id)
        assert (status, escrow, intent.status, paystack.refunded) == ("COMPLETED", "RELEASED", "FAILED", [])

    run(body)


def test_vendor_rejection_task_retried_after_a_lost_commit(paystack, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    from workers.tasks.escrow import _refund_rejected_async

    async def body(factory):  # type: ignore[no-untyped-def]
        order_id, _, _, _ = await _order(factory)

        def fail(_session):  # type: ignore[no-untyped-def]
            raise CommitLost

        def failing_factory():  # type: ignore[no-untyped-def]
            session = factory()
            event.listen(session.sync_session, "before_commit", lambda s: None if s.in_nested_transaction() else fail(s))
            return session

        monkeypatch.setattr("core.database.AsyncSessionLocal", failing_factory)
        with pytest.raises(CommitLost):
            await _refund_rejected_async(order_id)
        assert paystack.posts == 1 and (await _state(factory, order_id))[0] == "VENDOR_REJECTED"

        monkeypatch.setattr("core.database.AsyncSessionLocal", factory)
        await _refund_rejected_async(order_id)
        await _refund_rejected_async(order_id)
        assert paystack.posts == 1 and (await _state(factory, order_id))[:2] == ("REFUND_INITIATED", "REFUNDED")

    run(body)


def test_group_payment_duplicates_are_each_refunded_once(paystack) -> None:  # type: ignore[no-untyped-def]
    async def body(factory):  # type: ignore[no-untyped-def]
        ref = uuid.uuid4().hex

        async def work(db):  # type: ignore[no-untyped-def]
            ids = []
            for _ in range(2):  # two orders, the same amount, one shared Paystack payment
                s = await _seed(db)
                escrow = EscrowTransaction(order_id=s.order.id, provider="paystack", provider_ref=ref,
                                           amount_kobo=500, status=EscrowStatus.DUPLICATE)
                db.add(escrow)
                await db.flush()
                ids.append(str(escrow.id))
            return ids

        first, second = await _request(factory, work)

        def dup(escrow_id: str):  # type: ignore[no-untyped-def]
            return lambda db: PaymentService(db).refund_duplicate(escrow_id)

        with pytest.raises(CommitLost):
            await _request(factory, dup(first), lose_commit=True)
        assert await _request(factory, dup(second)) is True
        assert await _request(factory, dup(first)) is True
        assert await _request(factory, dup(first)) is False
        assert paystack.posts == 2 and paystack.refunded == [500, 500]

    run(body)


# ── The Paystack provider itself, against a fake HTTP API ─────────────────────

def _http(monkeypatch, handler) -> None:  # type: ignore[no-untyped-def]
    real = httpx.AsyncClient
    monkeypatch.setattr("services.payment.providers.paystack.httpx.AsyncClient",
                        lambda **kw: real(transport=httpx.MockTransport(handler), **kw))


@pytest.mark.parametrize("code,expected", [(400, "REFUND_FAILED"), (422, "REFUND_FAILED"),
                                           (408, "REFUND_NO_ANSWER"), (502, "REFUND_NO_ANSWER")])
def test_only_a_clear_refusal_counts_as_one(monkeypatch, code: int, expected: str) -> None:  # type: ignore[no-untyped-def]
    _http(monkeypatch, lambda _req: httpx.Response(code, json={"message": "m"}))
    with pytest.raises(AppError) as err:
        asyncio.run(PaystackProvider("sk_test_x").refund("ref", 100, "note"))
    assert err.value.code == expected


def test_list_refunds_uses_the_numeric_id_reads_every_page_and_filters(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    def row(n: int, of: int) -> dict:  # type: ignore[type-arg]
        return {"id": n, "transaction": of, "amount": 100, "status": "processed", "merchant_note": f"n{n}"}

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/transaction/verify/ref":
            return httpx.Response(200, content=json.dumps(
                {"data": {"id": 77, "status": "success", "amount": 100, "reference": "ref"}}))
        assert request.url.params["transaction"] == "77"
        page = int(request.url.params["page"])
        rows = [row(1, 77), row(2, 99)] if page == 1 else [row(3, 77)]
        return httpx.Response(200, json={"data": rows, "meta": {"pageCount": 2}})

    _http(monkeypatch, handler)
    found = asyncio.run(PaystackProvider("sk_test_x").list_refunds("ref"))
    assert [(r.refund_ref, r.note) for r in found] == [("1", "n1"), ("3", "n3")]
