"""Support chat: threads, retries, ticks, internal notes."""
import pytest

from core.exceptions import ForbiddenException, ValidationException
from services.support.service import SupportService
from tests.services.test_account_deletion import _user
from tests.services.test_admin_attention import run


def test_a_person_writes_staff_reply_and_ticks_follow() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust = await _user(db, "customer")
        staff = await _user(db, "customer_service")
        svc = SupportService(db)
        conv = await svc.conversation_for(cust.id)
        assert (await svc.conversation_for(cust.id)).id == conv.id  # one thread per person

        m1, created = await svc.post(conv, sender_id=str(cust.id), sender_role="user", body="Where is my order?", client_id="c1")
        again, created2 = await svc.post(conv, sender_id=str(cust.id), sender_role="user", body="Where is my order?", client_id="c1")
        assert created and not created2 and again.id == m1.id  # a retry is not a second message
        assert conv.status == "open" and conv.assignee_id is None

        r, _ = await svc.post(conv, sender_id=str(staff.id), sender_role="staff", body="Looking now.")
        assert conv.status == "waiting" and conv.assignee_id == staff.id and conv.first_staff_reply_at

        # the person's app receives the reply, then opens the thread
        assert await svc.mark_delivered(conv, "user", [str(r.id)]) == [str(r.id)]
        assert await svc.mark_delivered(conv, "user", [str(r.id)]) == []  # only once
        assert await svc.mark_read(conv, "user") == [str(r.id)]
        # their own message is not marked by them
        assert str(m1.id) not in await svc.mark_read(conv, "user")

    run(body)


def test_internal_notes_stay_with_staff_and_do_not_reopen() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust = await _user(db, "customer")
        staff = await _user(db, "super_admin")
        svc = SupportService(db)
        conv = await svc.conversation_for(cust.id)
        await svc.post(conv, sender_id=str(cust.id), sender_role="user", body="hi")
        await svc.post(conv, sender_id=str(staff.id), sender_role="staff", body="Check payment first", internal=True)
        assert conv.status == "open" and conv.first_staff_reply_at is None  # a note is not a reply
        assert [m.body for m in await svc.messages(conv, staff=False)] == ["hi"]
        assert len(await svc.messages(conv, staff=True)) == 2
        with pytest.raises(ForbiddenException):
            await svc.post(conv, sender_id=str(cust.id), sender_role="user", body="x", internal=True)

    run(body)


def test_empty_and_foreign_photos_are_refused() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust = await _user(db, "customer")
        svc = SupportService(db)
        conv = await svc.conversation_for(cust.id)
        with pytest.raises(ValidationException):
            await svc.post(conv, sender_id=str(cust.id), sender_role="user", body="  ")
        with pytest.raises(ValidationException):
            await svc.post(conv, sender_id=str(cust.id), sender_role="user", body=None, image_key="support-chat/someone-else/a.jpg")
        ok, _ = await svc.post(conv, sender_id=str(cust.id), sender_role="user", body=None, image_key=f"support-chat/{conv.id}/a.jpg")
        assert ok.image_key and conv.last_message_preview == "📷 Photo"

    run(body)


def test_a_resolved_chat_reopens_when_the_person_writes() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust = await _user(db, "customer")
        svc = SupportService(db)
        conv = await svc.conversation_for(cust.id)
        conv.status = "resolved"
        await svc.post(conv, sender_id=str(cust.id), sender_role="user", body="one more thing")
        assert conv.status == "open"

    run(body)


def test_live_chat_over_http_and_websocket(client, monkeypatch) -> None:  # type: ignore[no-untyped-def]
    """A customer and a staff member talk through the real routes and the real socket."""
    from sqlalchemy.ext.asyncio import create_async_engine
    from sqlalchemy.pool import NullPool

    from services.support import router as support_router
    from tests.conftest import TEST_DATABASE_URL, app_session_factory
    from tests.services.test_admin_api_gaps import _auth, _commit_users

    # the socket opens its own sessions; point them at the test database
    monkeypatch.setattr(
        support_router, "AsyncSessionLocal",
        app_session_factory(create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)),
    )

    cust_id, staff_id = _commit_users("customer", "customer_service")
    cust, staff = _auth(cust_id, "customer"), _auth(staff_id, "customer_service")
    cust_token = cust["Authorization"].split()[1]
    staff_token = staff["Authorization"].split()[1]

    with client.websocket_connect(f"/ws/chat?token={cust_token}") as person, \
            client.websocket_connect(f"/ws/chat?token={staff_token}") as agent:
        sent = client.post("/support/messages", json={"body": "Where is my order?", "client_id": "k1"}, headers=cust)
        assert sent.status_code == 201, sent.text
        mid, conv = sent.json()["id"], sent.json()["conversation_id"]

        # the staff inbox hears about the thread and the message at once
        seen = {agent.receive_json()["type"], agent.receive_json()["type"]}
        assert seen == {"conversation", "message"}

        # a retry with the same client id is not a second message
        again = client.post("/support/messages", json={"body": "Where is my order?", "client_id": "k1"}, headers=cust)
        assert again.json()["id"] == mid

        # staff replies; the customer's open socket receives it
        reply = client.post(f"/admin/support/conversations/{conv}/messages", json={"body": "On it."}, headers=staff)
        assert reply.status_code == 201, reply.text
        got = person.receive_json()
        if got["message"]["sender_role"] == "user":  # the echo of their own message, for other devices
            got = person.receive_json()
        assert got["type"] == "message" and got["message"]["body"] == "On it." and got["message"]["sender_role"] == "staff"

        # the customer's app acknowledges it; staff see it delivered, then read
        person.send_json({"type": "ack", "ids": [got["message"]["id"]]})
        while (ev := agent.receive_json())["type"] != "delivered":
            pass
        assert ev["message_ids"] == [got["message"]["id"]]
        assert client.post("/support/read", headers=cust).status_code == 204
        while (ev := agent.receive_json())["type"] != "read":
            pass

        # typing travels both ways without being stored
        person.send_json({"type": "typing"})
        while (ev := agent.receive_json())["type"] != "typing":
            pass
        assert ev["from"] == "user"

    # an internal note never reaches the customer's history
    note = client.post(f"/admin/support/conversations/{conv}/messages", json={"body": "check payment", "internal": True}, headers=staff)
    assert note.status_code == 201
    history = client.get("/support/conversation", headers=cust).json()["messages"]
    assert [m["body"] for m in history] == ["Where is my order?", "On it."]
    # and a stranger cannot read someone else's thread
    other_id, = _commit_users("vendor")
    assert client.get(f"/admin/support/conversations/{conv}", headers=_auth(other_id, "vendor")).status_code == 403


def test_old_vendor_messages_move_into_the_support_thread() -> None:
    import importlib.util

    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from sqlalchemy import select

    from services.support.models import SupportConversation, SupportMessage
    from services.vendor.models import VendorMessage
    from tests.services.test_account_deletion import _vendor

    spec = importlib.util.spec_from_file_location("m", "migrations/versions/0046_vendor_messages_to_support.py")
    mig = importlib.util.module_from_spec(spec)  # type: ignore[arg-type]
    spec.loader.exec_module(mig)  # type: ignore[union-attr]

    async def body(db):  # type: ignore[no-untyped-def]
        owner, vendor = await _vendor(db)
        staff = await _user(db, "super_admin")
        from datetime import UTC, datetime, timedelta

        t0 = datetime.now(UTC) - timedelta(hours=1)  # real messages arrive at different moments
        db.add_all([
            VendorMessage(vendor_id=vendor.id, sender_role="admin", sender_id=staff.id, body="Please add a pickup pin", created_at=t0),
            VendorMessage(vendor_id=vendor.id, sender_role="vendor", sender_id=owner.id, body="Done, thanks", created_at=t0 + timedelta(minutes=5)),
        ])
        await db.flush()

        def migrate(sync):  # type: ignore[no-untyped-def]
            with Operations.context(MigrationContext.configure(sync)):
                mig.upgrade()
                mig.upgrade()  # twice is harmless

        await (await db.connection()).run_sync(migrate)
        conv = (await db.execute(select(SupportConversation).where(SupportConversation.user_id == owner.id))).scalar_one()
        msgs = list((await db.execute(
            select(SupportMessage).where(SupportMessage.conversation_id == conv.id).order_by(SupportMessage.created_at)
        )).scalars())
        assert [(m.sender_role, m.body) for m in msgs] == [("staff", "Please add a pickup pin"), ("user", "Done, thanks")]
        assert conv.status == "open" and conv.last_message_preview == "Done, thanks"

    run(body)
