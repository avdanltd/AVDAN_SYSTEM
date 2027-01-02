"""The audit log: who (name and role), what, why, and filtering. Rows can't be changed."""
import asyncio

import pytest
from pydantic import BaseModel, ValidationError
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from core.reasons import Reason
from services.analytics.audit import record_audit
from services.notification.staff import notify_roles
from tests.conftest import TEST_DATABASE_URL, app_session_factory
from tests.services.test_admin_api_gaps import _auth, _commit_users


class _Body(BaseModel):
    reason: Reason


@pytest.mark.parametrize("bad", ["", "  ", "ab", " a "])
def test_a_note_is_required(bad: str) -> None:
    with pytest.raises(ValidationError):
        _Body(reason=bad)
    assert _Body(reason="  Fake documents  ").reason == "Fake documents"


def _write(actor: str, **kw) -> None:  # type: ignore[no-untyped-def]
    async def go() -> None:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with app_session_factory(engine)() as db:
            record_audit(db, actor, kw.pop("action"), kw.pop("target_type", "vendor"), kw.pop("target_id", None), **kw)
            await db.commit()
        await engine.dispose()

    asyncio.run(go())


def test_entries_carry_the_note_the_name_and_can_be_searched(client) -> None:  # type: ignore[no-untyped-def]
    boss, sales = _commit_users("super_admin", "sales")
    _write(sales, action="vendor.suspend", target_id="v1", reason="Selling fake goods", target_label="Ada Stores")
    _write(sales, action="payout.approve", target_type="payout_request", amount_kobo=500_000, reference="TRF_123")
    headers = _auth(boss, "super_admin")

    everything = client.get("/admin/audit-log?page_size=100", headers=headers).json()["items"]
    suspend = next(e for e in everything if e["action"] == "vendor.suspend")
    assert suspend["reason"] == "Selling fake goods" and suspend["target_label"] == "Ada Stores"
    assert suspend["actor_name"] == "The sales"

    found = client.get("/admin/audit-log?search=fake goods", headers=headers).json()
    assert [e["action"] for e in found["items"]] == ["vendor.suspend"]
    assert client.get("/admin/audit-log?search=TRF_123", headers=headers).json()["total"] == 1
    assert client.get("/admin/audit-log?action_group=payout", headers=headers).json()["items"][0]["amount_kobo"] == 500_000
    assert client.get("/admin/audit-log?search=100%25", headers=headers).json()["total"] == 0  # % is literal
    mine = client.get(f"/admin/audit-log?actor_id={sales}", headers=headers).json()
    assert mine["total"] == 2


def test_the_role_at_the_time_is_recorded_for_the_request_actor(client) -> None:  # type: ignore[no-untyped-def]
    boss, staff = _commit_users("super_admin", "customer_service")
    headers = _auth(boss, "super_admin")
    client.patch(f"/admin/users/{staff}/role", json={"role": "finance"}, headers=headers)
    entry = next(e for e in client.get("/admin/audit-log?search=role_change", headers=headers).json()["items"])
    assert entry["actor_role"] == "super_admin" and entry["actor_role_label"] == "Super Admin"
    assert entry["before"] == {"role": "customer_service"} and entry["metadata"] == {"role": "finance"}


def test_only_a_super_admin_can_read_the_log(client) -> None:  # type: ignore[no-untyped-def]
    for role in ("customer_service", "sales", "logistics", "finance", "marketing"):
        [uid] = _commit_users(role)
        assert client.get("/admin/audit-log", headers=_auth(uid, role)).status_code == 403, role


def test_notify_roles_reaches_active_holders_but_not_the_actor() -> None:
    from tests.services.test_account_deletion import _user
    from tests.services.test_admin_attention import run

    async def body(db):  # type: ignore[no-untyped-def]
        from sqlalchemy import select

        from services.notification.models import Notification

        a, b, c = await _user(db, "super_admin"), await _user(db, "super_admin"), await _user(db, "sales")
        n = await notify_roles(db, ["super_admin"], "vendor_suspended", "Vendor suspended", "Ada Stores", {"vendor_id": "v1"}, exclude_user_id=str(a.id))
        await db.flush()
        rows = (await db.execute(select(Notification).where(Notification.type == "vendor_suspended"))).scalars().all()
        got = {r.user_id for r in rows}
        assert n == len(rows) and b.id in got and a.id not in got and c.id not in got
        assert rows[0].content["title"] == "Vendor suspended" and rows[0].content["vendor_id"] == "v1"

    run(body)
