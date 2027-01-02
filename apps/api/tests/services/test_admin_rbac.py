"""Role-based access in the admin portal: what each staff role can and cannot reach.

The API is the authority. A page hidden in the menu is still refused here when its address is typed
in by hand, so these tests call the endpoints directly as each role.
"""
import re
import time
import uuid

import pytest
from fastapi.routing import APIRoute

from core.permissions import (
    ALL_PERMISSIONS,
    ROLE_PERMISSIONS,
    STAFF_ROLES,
    can,
    mask_email,
    mask_phone,
)
from tests.services.test_admin_api_gaps import _auth, _commit_users

ADMIN_PREFIXES = ("/admin",)


def _guards(dependant) -> list[tuple[str, ...]]:  # type: ignore[no-untyped-def]
    """The permission lists of every access guard on a route (a guard carries `.permissions`)."""
    found = []
    for dep in dependant.dependencies:
        perms = getattr(dep.call, "permissions", None)
        if perms is not None:
            found.append(tuple(perms))
        found += _guards(dep)
    return found


def _admin_routes(client) -> list[APIRoute]:  # type: ignore[no-untyped-def]
    return [r for r in client.app.routes if isinstance(r, APIRoute) and r.path.startswith(ADMIN_PREFIXES)]


def _url(path: str) -> str:
    return re.sub(r"\{[^}]+\}", str(uuid.uuid4()), path)


def test_every_permission_a_role_holds_exists() -> None:
    for role, held in ROLE_PERMISSIONS.items():
        assert held <= ALL_PERMISSIONS, f"{role}: {held - ALL_PERMISSIONS}"
    assert set(ROLE_PERMISSIONS) == set(STAFF_ROLES)


def test_every_admin_endpoint_has_an_access_guard(client) -> None:  # type: ignore[no-untyped-def]
    unguarded = [f"{sorted(r.methods)} {r.path}" for r in _admin_routes(client) if not _guards(r.dependant)]
    assert not unguarded, f"admin endpoints with no role/permission guard: {unguarded}"


@pytest.mark.parametrize("role", ["customer", "vendor", "rider", "agent"])
def test_non_staff_are_refused_everywhere_in_admin(client, role) -> None:  # type: ignore[no-untyped-def]
    [uid] = _commit_users(role)
    headers = _auth(uid, role)
    for route in _admin_routes(client):
        for method in route.methods - {"HEAD", "OPTIONS"}:
            status = client.request(method, _url(route.path), headers=headers).status_code
            assert status == 403, f"{role} {method} {route.path} -> {status}"


@pytest.mark.parametrize("role", STAFF_ROLES)
def test_each_role_is_let_in_or_refused_exactly_as_its_permissions_say(client, role) -> None:  # type: ignore[no-untyped-def]
    [uid] = _commit_users(role)
    headers = _auth(uid, role)
    checked = 0
    for route in _admin_routes(client):
        guards = _guards(route.dependant)
        # A route may stack guards; the caller needs to pass every one. A guard with no
        # permissions listed means "any staff".
        allowed = all((not g) or any(can(role, p) for p in g) for g in guards)
        for method in route.methods - {"HEAD", "OPTIONS"}:
            status = client.request(method, _url(route.path), headers=headers).status_code
            if allowed:
                assert status != 403, f"{role} {method} {route.path} -> {status}"
            else:
                assert status == 403, f"{role} {method} {route.path} -> {status}"
            checked += 1
    assert checked > 50


# ── The rules written in the brief, spelled out ───────────────────────────────

def _status(client, role: str, method: str, path: str, **kw) -> int:  # type: ignore[no-untyped-def]
    [uid] = _commit_users(role)
    return client.request(method, path, headers=_auth(uid, role), **kw).status_code


@pytest.mark.parametrize("path", [
    "/admin/analytics/overview", "/admin/analytics/revenue", "/admin/payouts", "/admin/finance/summary?start=2026-01-01T00:00:00Z&end=2026-01-02T00:00:00Z",
    "/admin/config", "/admin/audit-log",
])
def test_customer_service_cannot_open_money_or_config_pages(client, path) -> None:  # type: ignore[no-untyped-def]
    assert _status(client, "customer_service", "GET", path) == 403


def test_customer_service_can_read_records_but_not_change_them(client) -> None:  # type: ignore[no-untyped-def]
    for path in ("/admin/orders", "/admin/vendors", "/admin/products", "/admin/hubs", "/admin/disputes", "/admin/users"):
        assert _status(client, "customer_service", "GET", path) == 200, path
    assert _status(client, "customer_service", "PATCH", f"/admin/vendors/{uuid.uuid4()}/status", json={"status": "suspended"}) == 403
    assert _status(client, "customer_service", "POST", f"/admin/disputes/{uuid.uuid4()}/resolve", json={}) == 403
    assert _status(client, "customer_service", "POST", f"/admin/payment/refund/{uuid.uuid4()}", json={}) == 403
    assert _status(client, "customer_service", "POST", "/admin/hubs", json={}) == 403


def test_only_super_admin_sees_or_creates_staff(client) -> None:  # type: ignore[no-untyped-def]
    super_id, cs_id, sales_id = _commit_users("super_admin", "customer_service", "sales")
    staff_login = {"email": "x@example.com", "name": "X", "role": "sales"}
    for role, uid in (("customer_service", cs_id), ("sales", sales_id)):
        res = client.post("/admin/users", json=staff_login, headers=_auth(uid, role))
        assert res.status_code == 403, role
    res = client.get("/admin/users?page_size=100", headers=_auth(cs_id, "customer_service")).json()
    assert not [u for u in res["items"] if u["role"] in STAFF_ROLES], "staff accounts leaked to a non-super-admin"
    counts = client.get("/admin/users/counts", headers=_auth(cs_id, "customer_service")).json()
    assert not set(counts["by_role"]) & set(STAFF_ROLES)
    mine = client.get("/admin/users?page_size=100", headers=_auth(super_id, "super_admin")).json()
    assert any(u["role"] == "customer_service" for u in mine["items"])


def test_contact_details_are_masked_unless_the_role_needs_them(client) -> None:  # type: ignore[no-untyped-def]
    cust, cs, logi, boss = _commit_users("customer", "customer_service", "logistics", "super_admin")

    def phone_and_email(uid: str, role: str) -> tuple[str, str]:
        rows = client.get("/admin/users?role=customer&page_size=100", headers=_auth(uid, role)).json()["items"]
        row = next(u for u in rows if u["id"] == cust)
        return row["phone"], row["email"]

    real_phone, real_email = phone_and_email(boss, "super_admin")
    assert phone_and_email(cs, "customer_service") == (mask_phone(real_phone), mask_email(real_email))
    # Logistics needs the phone number to deliver, not the email address.
    assert phone_and_email(logi, "logistics") == (real_phone, mask_email(real_email))


def test_sales_rules(client) -> None:  # type: ignore[no-untyped-def]
    vid = uuid.uuid4()
    assert _status(client, "sales", "PATCH", f"/admin/vendors/{vid}/status", json={"status": "suspended"}) != 403
    assert _status(client, "sales", "POST", f"/admin/products/{vid}/approve", json={"price_kobo": 100}) != 403
    for path in ("/admin/support/conversations", "/admin/disputes", "/admin/payouts", "/admin/config", "/admin/analytics/revenue"):
        assert _status(client, "sales", "GET", path) == 403, path
    assert _status(client, "sales", "PATCH", f"/admin/orders/{vid}/status", json={"status": "CANCELLED", "reason": "x"}) == 403
    assert not can("sales", "vendors:sensitive") and not can("sales", "products:delete")


def test_logistics_can_move_a_parcel_but_not_cancel_it(client) -> None:  # type: ignore[no-untyped-def]
    oid = uuid.uuid4()
    for state in ("CANCELLED", "REFUND_INITIATED", "COMPLETED", "PAYMENT_RELEASED"):
        assert _status(client, "logistics", "PATCH", f"/admin/orders/{oid}/status", json={"status": state, "reason": "Not allowed"}) == 403, state
    assert _status(client, "logistics", "PATCH", f"/admin/orders/{oid}/status", json={"status": "OUT_FOR_DELIVERY", "reason": "Customer asked"}) != 403
    for path in ("/admin/support/conversations", "/admin/disputes", "/admin/payouts", "/admin/config", "/admin/escrow"):
        assert _status(client, "logistics", "GET", path) in (403, 404), path
    assert _status(client, "logistics", "PATCH", f"/admin/vendors/{oid}/status", json={"status": "suspended"}) == 403


def test_finance_rules(client) -> None:  # type: ignore[no-untyped-def]
    oid = uuid.uuid4()
    assert _status(client, "finance", "GET", "/admin/payouts") == 200
    assert _status(client, "finance", "POST", f"/admin/payment/refund/{oid}", json={"amount_kobo": 1, "reason": "x"}) != 403
    for method, path in (("PATCH", f"/admin/vendors/{oid}/status"), ("PATCH", f"/admin/orders/{oid}/status"), ("POST", "/admin/users")):
        assert _status(client, "finance", method, path, json={}) == 403, path
    assert _status(client, "finance", "GET", "/admin/config") == 403
    assert _status(client, "finance", "GET", "/admin/support/conversations") == 403
    assert can("finance", "vendors:bank") and not can("finance", "vendors:sensitive")


def test_marketing_rules(client) -> None:  # type: ignore[no-untyped-def]
    for path in ("/admin/hubs", "/admin/payouts", "/admin/disputes", "/admin/config", "/admin/support/conversations"):
        assert _status(client, "marketing", "GET", path) == 403, path
    assert _status(client, "marketing", "GET", "/admin/orders") == 200
    assert can("marketing", "promotions:edit") and not can("marketing", "promotions:approve")
    assert not can("marketing", "users:phone") and not can("marketing", "users:email")


def test_old_tokens_still_work_and_mean_the_new_roles(client) -> None:  # type: ignore[no-untyped-def]
    # A token issued before the rename says `admin`; it must keep working as Super Admin.
    [uid] = _commit_users("super_admin")
    assert client.get("/admin/config", headers=_auth(uid, "admin")).status_code == 200
    [cs] = _commit_users("customer_service")
    assert client.get("/admin/config", headers=_auth(cs, "support")).status_code == 403


def test_me_lists_what_the_role_may_do(client) -> None:  # type: ignore[no-untyped-def]
    [uid] = _commit_users("sales")
    me = client.get("/auth/me", headers=_auth(uid, "sales")).json()
    assert me["role"] == "sales" and me["role_label"] == "Sales"
    assert "vendors:approve" in me["permissions"] and "payouts:view" not in me["permissions"]


def test_the_web_apps_copy_of_the_table_is_up_to_date() -> None:
    from pathlib import Path

    from scripts.export_permissions import TARGET, render

    assert Path(TARGET).read_text() == render(), (
        "packages/types/src/permissions.ts is stale: run `uv run python scripts/export_permissions.py` in apps/api"
    )


def test_super_admin_changes_a_staff_role_and_it_is_logged(client) -> None:  # type: ignore[no-untyped-def]
    boss, other_boss, staff = _commit_users("super_admin", "super_admin", "customer_service")
    headers = _auth(boss, "super_admin")
    old_sign_in = _auth(staff, "customer_service")
    time.sleep(1.1)  # token times are whole seconds
    res = client.patch(f"/admin/users/{staff}/role", json={"role": "finance"}, headers=headers)
    assert res.status_code == 200 and res.json()["role"] == "finance", res.text
    log = client.get("/admin/audit-log?page_size=50", headers=headers).json()["items"]
    entry = next(e for e in log if e["action"] == "user.role_change" and e["resource_id"] == staff)
    assert entry["metadata"] == {"role": "finance"}
    # Their old sign-in stops working at once, so the new role applies on the next sign-in.
    assert client.get("/auth/me", headers=old_sign_in).status_code == 401
    # You can't change your own role, and a non-staff role can't be assigned through here.
    assert client.patch(f"/admin/users/{boss}/role", json={"role": "sales"}, headers=headers).status_code == 400
    assert client.patch(f"/admin/users/{staff}/role", json={"role": "customer"}, headers=headers).status_code == 422
    assert other_boss


def test_only_a_super_admin_can_change_roles(client) -> None:  # type: ignore[no-untyped-def]
    cs, staff = _commit_users("customer_service", "sales")
    res = client.patch(f"/admin/users/{staff}/role", json={"role": "finance"}, headers=_auth(cs, "customer_service"))
    assert res.status_code == 403


def test_migration_0047_keeps_existing_staff_in_their_new_role() -> None:
    import importlib.util

    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from sqlalchemy import select

    from tests.services.test_account_deletion import _user
    from tests.services.test_admin_attention import run

    spec = importlib.util.spec_from_file_location("m", "migrations/versions/0047_staff_roles.py")
    mig = importlib.util.module_from_spec(spec)  # type: ignore[arg-type]
    spec.loader.exec_module(mig)  # type: ignore[union-attr]

    async def body(db):  # type: ignore[no-untyped-def]
        from services.auth.models import User

        old_admin, old_support, customer = await _user(db, "admin"), await _user(db, "support"), await _user(db, "customer")
        await db.flush()

        def migrate(sync):  # type: ignore[no-untyped-def]
            with Operations.context(MigrationContext.configure(sync)):
                mig.upgrade()

        await (await db.connection()).run_sync(migrate)
        await db.refresh(old_admin), await db.refresh(old_support), await db.refresh(customer)
        assert (old_admin.role, old_support.role, customer.role) == ("super_admin", "customer_service", "customer")
        assert old_admin.id and (await db.execute(select(User).where(User.id == old_admin.id))).scalar_one()

    run(body)
