"""Rider assignment, the failed-parcel loop, evidence, hub figures, after-commit side effects and
rider location history."""
import uuid
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import select, text

from core.database import after_commit
from core.exceptions import AppError, ValidationException
from services.auth.models import User
from services.dispatch.models import Rider, RiderLocation
from services.dispatch.service import DispatchService
from services.qa.models import QAInspection
from services.qa.schemas import QAFailRequest
from services.qa.service import QAService
from tests.services.test_admin_attention import run
from tests.services.test_admin_drilldown import _order, _party
from tests.services.test_hub_details import _agent


class _Redis:
    async def setex(self, *a) -> None: ...  # type: ignore[no-untyped-def]
    async def publish(self, *a) -> None: ...  # type: ignore[no-untyped-def]
    async def delete(self, *a) -> None: ...  # type: ignore[no-untyped-def]


async def _rider(db, status: str = "active", online: bool = True) -> Rider:  # type: ignore[no-untyped-def]
    user = User(role="rider", email=f"{uuid.uuid4().hex[:8]}@t.io", password_hash="x", name="R", status=status)
    db.add(user)
    await db.flush()
    rider = Rider(user_id=user.id, online=online)
    db.add(rider)
    await db.flush()
    return rider


def test_assigned_order_needs_reassign_and_inactive_riders_are_refused() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, first = await _party(db)
        o = await _order(db, cust, vendor, "READY_FOR_PICKUP", datetime.now(UTC))
        offline, suspended = await _rider(db, online=False), await _rider(db, status="suspended")
        svc = DispatchService(db, _Redis())  # type: ignore[arg-type]

        await svc.assign_rider(str(o.id), str(first.id))
        assert (await svc.assign_rider(str(o.id), str(first.id))).id == first.id  # repeat is a no-op
        for rider_id in (str(offline.id), None):
            with pytest.raises(AppError) as exc:
                await svc.assign_rider(str(o.id), rider_id)
            assert exc.value.code == "RIDER_ALREADY_ASSIGNED"
        with pytest.raises(AppError) as exc:
            await svc.assign_rider(str(o.id), str(suspended.id), reassign=True)
        assert exc.value.code == "RIDER_NOT_ELIGIBLE"
        # Handing an order to an offline rider by name stays possible.
        await svc.assign_rider(str(o.id), str(offline.id), reassign=True)
        assert o.rider_id == offline.id
        assert suspended.id not in [r.id for r in await svc.get_available_riders(None)]

    run(body)


def test_failed_parcel_goes_back_and_a_second_round_can_be_decided() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _agent(db)
        cust, vendor, _ = await _party(db)
        o = await _order(db, cust, vendor, "ARRIVED_AT_HUB", datetime.now(UTC), hub_id=s.hub.id)
        svc, agent, oid = QAService(db), str(s.user.id), str(o.id)
        await svc.receive_order(agent, oid)
        with pytest.raises(AppError):
            await svc.replacement_received(agent, oid)  # nothing has failed yet

        url = f"/uploads/qa-evidence/{oid}/a.jpg"
        await svc.add_evidence_url(agent, oid, url)
        await svc.add_evidence_url(agent, oid, f"/uploads/qa-evidence/{oid}/b.jpg")
        await db.flush()
        await svc.remove_evidence(agent, oid, "b.jpg")
        await db.flush()
        with pytest.raises(ValidationException):
            await svc.qa_fail(agent, oid, QAFailRequest(notes="torn", evidence_urls=["https://x.io/a.jpg"]))
        await svc.qa_fail(agent, oid, QAFailRequest(notes="torn"))
        assert (await svc.send_back_to_vendor(agent, oid)).status == "VENDOR_REMEDIATION"
        with pytest.raises(AppError):
            await svc.send_back_to_vendor(agent, oid)
        replaced = await svc.replacement_received(agent, oid)
        # The route reads updated_at; a lazy load here is the 500 it used to answer with.
        assert (replaced.status, replaced.updated_at is not None) == ("QA_IN_PROGRESS", True)
        await svc.add_evidence_url(agent, oid, f"/uploads/qa-evidence/{oid}/c.jpg")
        await db.flush()
        assert (await svc.qa_pass(agent, oid, "  replacement is fine  ")).status == "QA_PASSED"

        rounds = (await db.execute(select(QAInspection).where(QAInspection.order_id == o.id))).scalars().all()
        by_result = {r.result: r for r in rounds}
        assert len(rounds) == 2
        assert (by_result["fail"].notes, by_result["fail"].evidence_urls) == ("torn", [url])
        assert (by_result["pass"].notes, by_result["pass"].evidence_urls) == ("replacement is fine", [])
        data = await svc.get_hub_analytics(agent, 1)
        assert (data["orders_processed"], data["qa_pass_count"], data["qa_fail_count"]) == (1, 1, 1)

    run(body, autoflush=False)  # as the app does


def test_hub_today_starts_at_lagos_midnight_and_open_inspections_do_not_lower_the_pass_rate() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        s = await _agent(db)
        cust, vendor, _ = await _party(db)
        midnight = datetime.now(ZoneInfo("Africa/Lagos")).replace(hour=0, minute=0, second=0, microsecond=0)
        for created, result in ((midnight, "pass"), (midnight, "pending"), (midnight - timedelta(minutes=1), "fail")):
            o = await _order(db, cust, vendor, "QA_IN_PROGRESS", created, hub_id=s.hub.id)
            row = QAInspection(order_id=o.id, agent_id=s.user.id, hub_id=s.hub.id, result=result)
            row.created_at = created
            db.add(row)
        await db.flush()
        data = await QAService(db).get_hub_analytics(str(s.user.id), 1)
        assert (data["orders_processed"], data["qa_fail_count"], data["qa_pass_rate_pct"]) == (2, 0, 100.0)

    run(body)


def test_arrival_time_comes_from_the_rider_event() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust, vendor, _ = await _party(db)
        o = await _order(db, cust, vendor, "IN_TRANSIT_TO_HUB", datetime.now(UTC))
        from services.orders.service import OrderService

        await OrderService(db).transition(str(o.id), "ARRIVED_AT_HUB", None, "rider")
        assert o.id in await QAService(db).arrival_times([o.id])

    run(body)


def test_side_effects_run_only_after_the_outer_commit() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        ran: list[str] = []
        await db.execute(text("SELECT 1"))
        after_commit(db, lambda: ran.append("rolled back"))
        await db.rollback()
        await db.execute(text("SELECT 1"))
        after_commit(db, lambda: ran.append("kept"))
        async with db.begin_nested():
            await db.execute(text("SELECT 1"))
        assert ran == []  # releasing a savepoint is not a commit
        await db.commit()
        assert ran == ["kept"]

    run(body)


def test_location_update_survives_a_missing_partition() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        rider = await _rider(db)
        # Production's table is partitioned by day; rebuild it that way, with no partitions at
        # all. Postgres DDL is transactional, so the test's rollback restores the plain table.
        await db.execute(text("DROP TABLE rider_locations"))
        await db.execute(text(
            "CREATE TABLE rider_locations (id uuid NOT NULL DEFAULT gen_random_uuid(), rider_id uuid NOT NULL, "
            "lat numeric(10,8) NOT NULL, lng numeric(11,8) NOT NULL, "
            "recorded_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (id, recorded_at)) "
            "PARTITION BY RANGE (recorded_at)"
        ))
        svc = DispatchService(db, _Redis())  # type: ignore[arg-type]
        for lat in (6.5, 6.6):
            await svc.update_location(str(rider.user_id), lat, 3.4)
        assert len((await db.execute(select(RiderLocation))).scalars().all()) == 2

    run(body)
