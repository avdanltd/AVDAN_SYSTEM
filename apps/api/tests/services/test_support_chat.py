"""Support chat: threads, retries, ticks, internal notes."""
import pytest

from core.exceptions import ForbiddenException, ValidationException
from services.support.service import SupportService
from tests.services.test_account_deletion import _user
from tests.services.test_admin_attention import run


def test_a_person_writes_staff_reply_and_ticks_follow() -> None:
    async def body(db):  # type: ignore[no-untyped-def]
        cust = await _user(db, "customer")
        staff = await _user(db, "support")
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
        staff = await _user(db, "admin")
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
