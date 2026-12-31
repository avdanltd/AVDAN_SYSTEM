"""The conversation between AVDAN staff and a vendor.

It is the vendor's support thread (services/support): one conversation per person, shared with
the support inbox. These functions keep the older vendor/admin message endpoints working over
that thread, so apps still on the old screens and the admin vendor page see the same messages."""
from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import NotFoundException, ValidationException
from services.auth.models import User
from services.notification.models import Notification
from services.support.models import SupportMessage
from services.support.service import MAX_LEN, SupportService
from services.vendor.models import Vendor


@dataclass
class ThreadMessage:
    """A support message in the shape the vendor/admin message endpoints have always returned."""

    id: uuid.UUID
    sender_role: str  # "admin" | "vendor"
    body: str
    created_at: datetime
    read_at: datetime | None
    source: SupportMessage


def _legacy(m: SupportMessage) -> ThreadMessage:
    return ThreadMessage(
        id=m.id, sender_role="vendor" if m.sender_role == "user" else "admin",
        body=m.body or "📷 Photo", created_at=m.created_at, read_at=m.read_at, source=m,
    )


async def _vendor(db: AsyncSession, vendor_id: uuid.UUID) -> Vendor:
    vendor = (await db.execute(select(Vendor).where(Vendor.id == vendor_id))).scalar_one_or_none()
    if vendor is None:
        raise NotFoundException("Vendor not found")
    return vendor


async def list_thread(db: AsyncSession, vendor_id: uuid.UUID, reader: str) -> list[ThreadMessage]:
    """The whole thread, oldest first. Opening it marks the *other* side's messages as read."""
    vendor = await _vendor(db, vendor_id)
    svc = SupportService(db)
    conv = await svc.conversation_for(vendor.user_id)
    rows = await svc.messages(conv, staff=False)
    await svc.mark_read(conv, "user" if reader == "vendor" else "staff")
    return [_legacy(m) for m in rows]


async def unread_count(db: AsyncSession, vendor_id: uuid.UUID, reader: str) -> int:
    vendor = await _vendor(db, vendor_id)
    conv = await SupportService(db).conversation_for(vendor.user_id)
    other = "staff" if reader == "vendor" else "user"
    return (await db.execute(
        select(func.count()).select_from(SupportMessage).where(
            SupportMessage.conversation_id == conv.id, SupportMessage.sender_role == other,
            SupportMessage.internal.is_(False), SupportMessage.read_at.is_(None),
        )
    )).scalar_one()


def _snippet(text: str, n: int = 140) -> str:
    text = " ".join(text.split())
    return text if len(text) <= n else text[: n - 1] + "…"


async def post_message(
    db: AsyncSession, vendor: Vendor, sender_role: str, sender_id: str, body: str
) -> ThreadMessage:
    """Add a message and tell the other side: the vendor when staff write, every active admin and
    support user when the vendor replies. Staff-to-vendor messages also go out by push and email
    (see notify_vendor_message) so a vendor who isn't looking at the app still finds out."""
    text = (body or "").strip()
    if not text:
        raise ValidationException("Write a message first.")
    if len(text) > MAX_LEN:
        raise ValidationException(f"Messages can be at most {MAX_LEN} characters.")
    if sender_role not in ("admin", "vendor"):
        raise ValidationException("Unknown sender.")

    svc = SupportService(db)
    conv = await svc.conversation_for(vendor.user_id)
    saved, _created = await svc.post(
        conv, sender_id=sender_id, sender_role="staff" if sender_role == "admin" else "user", body=text
    )

    now = datetime.now(UTC)
    if sender_role == "admin":
        db.add(Notification(
            user_id=vendor.user_id, type="vendor_message", channel="in_app", sent_at=now,
            content={"title": "Message from AVDAN", "body": _snippet(text), "vendor_id": str(vendor.id)},
        ))
        try:
            from workers.tasks.notifications import notify_vendor_message

            notify_vendor_message.apply_async(args=[str(vendor.user_id), text], countdown=3)
        except Exception:  # noqa: BLE001 - the in-app message is saved; push/email is best effort
            pass
    else:
        admins = (await db.execute(
            select(User.id).where(User.role.in_(["super_admin", "customer_service"]), User.status == "active")
        )).scalars().all()
        for admin_id in admins:
            db.add(Notification(
                user_id=admin_id, type="vendor_message", channel="in_app", sent_at=now,
                content={
                    "title": f"{vendor.name} replied",
                    "body": _snippet(text),
                    "vendor_id": str(vendor.id),
                },
            ))
    return _legacy(saved)


async def announce(db: AsyncSession, message: ThreadMessage) -> None:
    """Push a just-committed message to the open chat screens. Call after the commit."""
    svc = SupportService(db)
    conv = await svc.get(str(message.source.conversation_id))
    await svc.announce(conv, message.source)
