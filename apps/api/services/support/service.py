"""Support chat: one thread per person, answered by a shared staff inbox.

Messages are written over REST (so a dropped socket never loses one) and pushed live over the
websocket (see router.ws_router) through Redis pub/sub: `chat:user:{id}` reaches one person's
devices, `chat:staff` reaches every staff inbox.
"""
from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import ForbiddenException, NotFoundException, ValidationException
from core.redis import redis_pool
from services.auth.models import User
from services.notification.models import Notification
from services.support.models import ConversationStatus, SupportConversation, SupportMessage

STAFF_ROLES = ("super_admin", "customer_service")  # roles with `support` access
MAX_LEN = 2000
HISTORY = 200
AVAILABLE_KEY = "support:available"  # Redis set of staff user ids who are taking chats


def _snippet(text: str | None, n: int = 140) -> str:
    text = " ".join((text or "").split())
    return text if len(text) <= n else text[: n - 1] + "…"


def message_dict(m: SupportMessage) -> dict:
    return {
        "id": str(m.id),
        "conversation_id": str(m.conversation_id),
        "sender_id": str(m.sender_id),
        "sender_role": m.sender_role,
        "body": m.body,
        "has_image": bool(m.image_key),
        "internal": m.internal,
        "client_id": m.client_id,
        "created_at": m.created_at.isoformat() if m.created_at else None,
        "delivered_at": m.delivered_at.isoformat() if m.delivered_at else None,
        "read_at": m.read_at.isoformat() if m.read_at else None,
    }


async def publish(event: dict, *, user_id: uuid.UUID | str | None = None, staff: bool = False) -> None:
    import redis.asyncio as aioredis

    redis = aioredis.Redis(connection_pool=redis_pool)
    try:
        payload = json.dumps(event)
        if user_id:
            await redis.publish(f"chat:user:{user_id}", payload)
        if staff:
            await redis.publish("chat:staff", payload)
    except Exception:  # noqa: BLE001 - realtime is best effort; the message is already saved
        pass
    finally:
        await redis.aclose()


class SupportService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def conversation_for(self, user_id: uuid.UUID | str) -> SupportConversation:
        uid = uuid.UUID(str(user_id))
        conv = (await self.db.execute(
            select(SupportConversation).where(SupportConversation.user_id == uid)
        )).scalar_one_or_none()
        if conv is None:
            conv = SupportConversation(user_id=uid, status=ConversationStatus.RESOLVED)
            self.db.add(conv)
            await self.db.flush()
        return conv

    async def get(self, conversation_id: str) -> SupportConversation:
        try:
            cid = uuid.UUID(conversation_id)
        except ValueError as exc:
            raise NotFoundException("Conversation not found") from exc
        conv = (await self.db.execute(
            select(SupportConversation).where(SupportConversation.id == cid)
        )).scalar_one_or_none()
        if conv is None:
            raise NotFoundException("Conversation not found")
        return conv

    async def messages(self, conv: SupportConversation, *, staff: bool) -> list[SupportMessage]:
        q = select(SupportMessage).where(SupportMessage.conversation_id == conv.id)
        if not staff:
            q = q.where(SupportMessage.internal.is_(False))
        rows = list((await self.db.execute(q.order_by(SupportMessage.created_at.desc()).limit(HISTORY))).scalars())
        rows.reverse()
        return rows

    async def post(
        self,
        conv: SupportConversation,
        *,
        sender_id: str,
        sender_role: str,  # "user" | "staff"
        body: str | None,
        image_key: str | None = None,
        client_id: str | None = None,
        internal: bool = False,
    ) -> tuple[SupportMessage, bool]:
        """Add a message. Returns (message, created); a retry with the same client_id returns the
        first copy instead of a duplicate."""
        text = (body or "").strip() or None
        if not text and not image_key:
            raise ValidationException("Write a message or attach a photo.")
        if text and len(text) > MAX_LEN:
            raise ValidationException(f"Messages can be at most {MAX_LEN} characters.")
        if image_key and not image_key.startswith(f"support-chat/{conv.id}/"):
            raise ValidationException("That photo does not belong to this conversation.")
        if internal and sender_role != "staff":
            raise ForbiddenException("Only staff can write internal notes.")

        if client_id:
            prior = (await self.db.execute(
                select(SupportMessage).where(
                    SupportMessage.conversation_id == conv.id, SupportMessage.client_id == client_id
                )
            )).scalar_one_or_none()
            if prior:
                return prior, False

        now = datetime.now(UTC)
        msg = SupportMessage(
            conversation_id=conv.id, sender_id=uuid.UUID(sender_id), sender_role=sender_role,
            body=text, image_key=image_key, internal=internal, client_id=client_id,
        )
        self.db.add(msg)
        await self.db.flush()
        await self.db.refresh(msg)  # fetch the server-side created_at

        if not internal:
            conv.last_message_at = now
            conv.last_message_preview = _snippet(text) if text else "📷 Photo"
            if sender_role == "user":
                conv.status = ConversationStatus.OPEN  # also reopens a resolved chat
            else:
                conv.status = ConversationStatus.WAITING
                if conv.first_staff_reply_at is None:
                    conv.first_staff_reply_at = now
                if conv.assignee_id is None:
                    conv.assignee_id = uuid.UUID(sender_id)  # replying claims it
        return msg, True

    async def announce(self, conv: SupportConversation, msg: SupportMessage) -> None:
        """Push the message live and, for the person's side, raise an in-app notification.
        Call after the transaction has committed."""
        event = {"type": "message", "message": message_dict(msg)}
        meta = await self.conversation_dict(conv)
        await publish({"type": "conversation", "conversation": meta}, staff=True)
        if msg.internal:
            await publish(event, staff=True)
            return
        await publish(event, user_id=conv.user_id, staff=True)

    async def notify_user(self, conv: SupportConversation, msg: SupportMessage) -> None:
        """A staff reply also lands as an in-app notification (and push) for someone not looking."""
        self.db.add(Notification(
            user_id=conv.user_id, type="support_message", channel="in_app", sent_at=datetime.now(UTC),
            content={"title": "AVDAN Support", "body": _snippet(msg.body) if msg.body else "Sent you a photo",
                     "conversation_id": str(conv.id)},
        ))

    async def conversation_dict(self, conv: SupportConversation) -> dict:
        user = (await self.db.execute(select(User).where(User.id == conv.user_id))).scalar_one_or_none()
        staff_unread = (await self.db.execute(
            select(func.count()).select_from(SupportMessage).where(
                SupportMessage.conversation_id == conv.id, SupportMessage.sender_role == "user",
                SupportMessage.read_at.is_(None),
            )
        )).scalar_one()
        return {
            "id": str(conv.id),
            "user_id": str(conv.user_id),
            "user_name": user.name if user else None,
            "user_role": user.role if user else None,
            "status": conv.status,
            "assignee_id": str(conv.assignee_id) if conv.assignee_id else None,
            "last_message_at": conv.last_message_at.isoformat() if conv.last_message_at else None,
            "last_message_preview": conv.last_message_preview,
            "unread": staff_unread,
        }

    async def mark_delivered(self, conv: SupportConversation, reader: str, ids: list[str]) -> list[str]:
        """`reader` ('user'|'staff') received these messages from the other side."""
        valid = []
        for i in ids:
            try:
                valid.append(uuid.UUID(i))
            except ValueError:
                continue
        if not valid:
            return []
        rows = (await self.db.execute(
            update(SupportMessage)
            .where(
                SupportMessage.conversation_id == conv.id, SupportMessage.id.in_(valid),
                SupportMessage.sender_role != reader, SupportMessage.delivered_at.is_(None),
            )
            .values(delivered_at=datetime.now(UTC))
            .returning(SupportMessage.id)
        )).scalars().all()
        return [str(r) for r in rows]

    async def mark_read(self, conv: SupportConversation, reader: str) -> list[str]:
        now = datetime.now(UTC)
        rows = (await self.db.execute(
            update(SupportMessage)
            .where(
                SupportMessage.conversation_id == conv.id, SupportMessage.sender_role != reader,
                SupportMessage.internal.is_(False), SupportMessage.read_at.is_(None),
            )
            .values(read_at=now, delivered_at=func.coalesce(SupportMessage.delivered_at, now))
            .returning(SupportMessage.id)
        )).scalars().all()
        return [str(r) for r in rows]

    async def announce_receipts(self, conv: SupportConversation, kind: str, ids: list[str]) -> None:
        if not ids:
            return
        event = {"type": kind, "conversation_id": str(conv.id), "message_ids": ids}
        await publish(event, user_id=conv.user_id, staff=True)

    async def inbox(self, *, status: str | None, scope: str, staff_id: str, limit: int = 100) -> list[dict]:
        q = select(SupportConversation).where(SupportConversation.last_message_at.is_not(None))
        if status:
            q = q.where(SupportConversation.status == status)
        if scope == "unassigned":
            q = q.where(SupportConversation.assignee_id.is_(None))
        elif scope == "mine":
            q = q.where(SupportConversation.assignee_id == uuid.UUID(staff_id))
        rows = (await self.db.execute(q.order_by(SupportConversation.last_message_at.desc()).limit(limit))).scalars().all()
        return [await self.conversation_dict(c) for c in rows]
