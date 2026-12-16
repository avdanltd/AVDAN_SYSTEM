"""
Several requests arriving at once must not collide: a new rider or vendor's first screen makes
several calls, each of which may create the profile row. Each call here has its own connection, as
requests do, and all of them have found no row before any of them inserts.
"""
import asyncio
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from core.exceptions import ConflictException
from services.auth.models import User, VendorProfile
from services.auth.schemas import RegisterCustomerRequest
from services.auth.service import AuthService
from services.dispatch.models import Rider
from services.dispatch.service import DispatchService
from services.vendor.models import Vendor
from services.vendor.service import VendorService
from tests.conftest import TEST_DATABASE_URL, app_session_factory

CALLS = 5


def _together(monkeypatch) -> None:
    """Hold every request after its first query until all of them have run theirs, so that the
    "is there one already?" check cannot see another request's row."""
    barrier = asyncio.Barrier(CALLS)
    execute = AsyncSession.execute

    async def held(session, *args, **kwargs):
        result = await execute(session, *args, **kwargs)
        if not session.info.get("waited"):
            session.info["waited"] = True
            await barrier.wait()
        return result

    monkeypatch.setattr(AsyncSession, "execute", held)


async def _race(monkeypatch, seed, call, count):
    engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
    sessions = app_session_factory(engine)
    try:
        async with sessions() as db:
            row = seed(db)
            await db.commit()

        async def request():
            async with sessions() as db:
                out = await call(db, row)
                await db.commit()
                return out

        _together(monkeypatch)
        results = await asyncio.gather(*(request() for _ in range(CALLS)), return_exceptions=True)
        monkeypatch.undo()
        async with sessions() as db:
            rows = (await db.execute(count(row))).scalar_one()
        return results, rows
    finally:
        await engine.dispose()


def _user(db, role: str) -> User:
    user = User(id=uuid.uuid4(), role=role, email=f"{uuid.uuid4().hex}@t.test", password_hash="x", status="active")
    db.add(user)
    return user


def test_concurrent_first_calls_create_one_rider(monkeypatch) -> None:
    async def call(db, user):
        return (await DispatchService(db, None).get_or_create_rider(str(user.id))).id

    results, rows = asyncio.run(_race(
        monkeypatch, lambda db: _user(db, "rider"), call,
        lambda user: select(func.count()).select_from(Rider).where(Rider.user_id == user.id),
    ))
    assert len(set(results)) == 1 and isinstance(results[0], uuid.UUID), results
    assert rows == 1


def test_concurrent_first_calls_create_one_vendor(monkeypatch) -> None:
    def seed(db):
        user = _user(db, "vendor")
        db.add(VendorProfile(user_id=user.id, business_name=f"Shop {user.id.hex[:8]}", business_type="retail"))
        return user

    async def call(db, user):
        return (await VendorService(db).get_or_create_vendor_for_user(str(user.id))).id

    results, rows = asyncio.run(_race(
        monkeypatch, seed, call,
        lambda user: select(func.count()).select_from(Vendor).where(Vendor.user_id == user.id),
    ))
    assert len(set(results)) == 1 and isinstance(results[0], uuid.UUID), results
    assert rows == 1


def test_double_submitted_sign_up_is_a_conflict_not_an_error(monkeypatch) -> None:
    email = f"{uuid.uuid4().hex}@example.com"
    phone = f"+23480{uuid.uuid4().int % 10**8:08d}"
    monkeypatch.setattr("workers.tasks.notifications.send_otp_email_task.delay", lambda *a: None)
    monkeypatch.setattr(AuthService, "_announce_new_user", lambda self, user: None)

    async def otp(self, user_id):
        return "000000"

    monkeypatch.setattr(AuthService, "_generate_otp", otp)

    async def call(db, _):
        data = RegisterCustomerRequest(name="A B", email=email, phone=phone, password="Passw0rd!23")
        await AuthService(db, None).register_customer(data)
        return "created"

    results, rows = asyncio.run(_race(
        monkeypatch, lambda db: None, call,
        lambda _: select(func.count()).select_from(User).where(User.email == email),
    ))
    assert results.count("created") == 1, results
    assert all(isinstance(r, ConflictException) for r in results if r != "created"), results
    assert rows == 1
