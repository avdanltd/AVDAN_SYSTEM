"""Hub privacy and queue paging, evidence rules, analytics periods and admin order totals."""
from datetime import UTC, datetime, timedelta

import pytest

from core.exceptions import AppError, ForbiddenException
from services.admin.service import AdminService
from services.analytics.service import AnalyticsService
from services.qa.models import QAInspection
from services.qa.router import _order_resp
from services.qa.service import QAService
from tests.services.test_admin_attention import run
from tests.services.test_admin_drilldown import _order, _party
from tests.services.test_hub_details import _agent


def test_hub_order_view_carries_nothing_about_the_customer() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _agent(db)
        cust, vendor, _ = await _party(db)
        o = await _order(db, cust, vendor, "ARRIVED_AT_HUB", datetime.now(UTC), hub_id=s.hub.id,
                         address={"name": "Ada Obi", "phone": "0803", "street": "7 Alishiba St", "city": "Ota"})
        loaded = await QAService(db).get_order_for_agent(str(s.user.id), str(o.id))
        resp = _order_resp(loaded, vendor_name=vendor.name)
        assert resp.customer_id == "" and resp.delivery_address == {}
        assert resp.customer_name is None and resp.customer_phone is None
        for secret in ("Ada Obi", "0803", "Alishiba", str(cust.id)):
            assert secret not in resp.model_dump_json()

    run(body)


def test_hub_queue_pages_oldest_first_and_reaches_every_order() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _agent(db)
        cust, vendor, _ = await _party(db)
        base = datetime(2033, 1, 1, tzinfo=UTC)
        ids = [(await _order(db, cust, vendor, "ARRIVED_AT_HUB", base + timedelta(hours=n), hub_id=s.hub.id)).id
               for n in range(23)]
        svc = QAService(db)
        first, total = await svc.list_inbound_orders(str(s.user.id), 1, 20, ["ARRIVED_AT_HUB"])
        second, _ = await svc.list_inbound_orders(str(s.user.id), 2, 20, ["ARRIVED_AT_HUB"])
        assert total == 23 and [o.id for o in first + second] == ids
        newest, _ = await svc.list_inbound_orders(str(s.user.id), 1, 20, ["ARRIVED_AT_HUB"], newest_first=True)
        assert newest[0].id == ids[-1]

    run(body)


def test_evidence_only_for_this_hubs_order_under_inspection() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _agent(db)
        other = await _agent(db)
        cust, vendor, _ = await _party(db)
        now = datetime.now(UTC)
        mine = await _order(db, cust, vendor, "QA_IN_PROGRESS", now, hub_id=s.hub.id)
        done = await _order(db, cust, vendor, "COMPLETED", now, hub_id=s.hub.id)
        unrouted = await _order(db, cust, vendor, "QA_IN_PROGRESS", now)
        svc = QAService(db)
        await svc.assert_can_add_evidence(str(s.user.id), str(mine.id))
        with pytest.raises(AppError) as not_qa:
            await svc.assert_can_add_evidence(str(s.user.id), str(done.id))
        assert not_qa.value.code == "NOT_IN_QA"
        for agent, order in ((other, mine), (s, unrouted)):
            with pytest.raises(ForbiddenException):
                await svc.assert_can_add_evidence(str(agent.user.id), str(order.id))
            with pytest.raises(ForbiddenException):
                await svc.qa_pass(str(agent.user.id), str(order.id))
        # The state machine refuses a decision on anything not under inspection.
        with pytest.raises(AppError) as blocked:
            await svc.qa_pass(str(s.user.id), str(done.id))
        assert blocked.value.code == "INVALID_TRANSITION"

    run(body)


def test_hub_analytics_counts_only_the_period() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _agent(db)
        cust, vendor, _ = await _party(db)
        now = datetime.now(UTC)
        for age, result in ((1, "pass"), (3, "fail"), (30, "pass")):
            o = await _order(db, cust, vendor, "QA_PASSED", now, hub_id=s.hub.id)
            row = QAInspection(order_id=o.id, agent_id=s.user.id, hub_id=s.hub.id, result=result)
            row.created_at = now - timedelta(days=age)
            db.add(row)
        await db.flush()
        week = await QAService(db).get_hub_analytics(str(s.user.id), 7)
        assert (week["orders_processed"], week["qa_pass_count"], week["qa_fail_count"]) == (2, 1, 1)
        quarter = await QAService(db).get_hub_analytics(str(s.user.id), 90)
        assert quarter["orders_processed"] == 3

    run(body)


@pytest.mark.parametrize(("window", "buckets"), [("24h", 24), ("7d", 7), ("30d", 30)])
def test_order_volume_window_and_paid_value(window: str, buckets: int) -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        svc = AnalyticsService(db)
        before = (await svc.get_order_volume(range_=window))["data"]
        cust, vendor, _ = await _party(db)
        now = datetime.now(UTC)
        await _order(db, cust, vendor, "PAID", now, total=700)
        for status in ("PENDING", "CANCELLED", "VENDOR_REJECTED"):
            await _order(db, cust, vendor, status, now, total=5000)
        await _order(db, cust, vendor, "PAID", now - timedelta(days=60), total=999)
        after = (await svc.get_order_volume(range_=window))["data"]
        assert len(after) == buckets
        assert sum(p["order_count"] for p in after) - sum(p["order_count"] for p in before) == 4
        assert sum(p["volume_kobo"] for p in after) - sum(p["volume_kobo"] for p in before) == 700

    run(body)


def test_admin_order_value_covers_every_page() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, _ = await _party(db)
        for _n in range(3):
            await _order(db, cust, vendor, "PAYMENT_RELEASE_PENDING", datetime.now(UTC), total=1000)
        await _order(db, cust, vendor, "DELIVERED", datetime.now(UTC), total=50)
        svc = AdminService(db)
        page, total = await svc.list_orders("PAYMENT_RELEASE_PENDING", str(vendor.id), None, 1, 1)
        value = await svc.orders_value_kobo("PAYMENT_RELEASE_PENDING", str(vendor.id), None)
        assert len(page) == 1 and total == 3 and value == 3 * (1000 + 500)

    run(body)

