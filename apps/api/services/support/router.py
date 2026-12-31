"""Support chat endpoints (REST + websocket). See service.py for the model."""
from __future__ import annotations

import asyncio
import json
import logging
import uuid

from fastapi import APIRouter, Depends, Response, WebSocket, WebSocketDisconnect
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import AsyncSessionLocal, get_db
from core.dependencies import CurrentUser, get_current_user, require_role
from core.exceptions import ForbiddenException
from core.permissions import require_permission
from core.redis import redis_pool
from core.roles import normalize_role
from core.security import decode_token
from services.storage.schemas import PresignUploadResponse
from services.storage.service import StorageService
from services.support.models import SupportMessage
from services.support.schemas import (
    AvailabilityRequest,
    PresignImageRequest,
    SendMessageRequest,
    StatusRequest,
)
from services.support.service import AVAILABLE_KEY, STAFF_ROLES, SupportService, message_dict

logger = logging.getLogger(__name__)

router = APIRouter()  # /support — the person's own thread
staff_router = APIRouter()  # /admin/support — the shared inbox
ws_router = APIRouter()  # /ws/chat

PEOPLE = ("customer", "vendor", "rider", "agent")


# ── The person's side ─────────────────────────────────────────────────────────

@router.get("/conversation")
async def my_conversation(
    current_user: CurrentUser = Depends(require_role(*PEOPLE)), db: AsyncSession = Depends(get_db)
) -> dict:
    svc = SupportService(db)
    conv = await svc.conversation_for(current_user.user_id)
    return {
        "conversation": await svc.conversation_dict(conv),
        "messages": [message_dict(m) for m in await svc.messages(conv, staff=False)],
    }


@router.post("/messages", status_code=201)
async def send_message(
    data: SendMessageRequest,
    current_user: CurrentUser = Depends(require_role(*PEOPLE)),
    db: AsyncSession = Depends(get_db),
) -> dict:
    svc = SupportService(db)
    conv = await svc.conversation_for(current_user.user_id)
    msg, created = await svc.post(
        conv, sender_id=current_user.user_id, sender_role="user",
        body=data.body, image_key=data.image_key, client_id=data.client_id,
    )
    out = message_dict(msg)
    await db.commit()
    if created:
        await svc.announce(conv, msg)
    return out


@router.post("/read", status_code=204)
async def mark_my_thread_read(
    current_user: CurrentUser = Depends(require_role(*PEOPLE)), db: AsyncSession = Depends(get_db)
) -> Response:
    svc = SupportService(db)
    conv = await svc.conversation_for(current_user.user_id)
    ids = await svc.mark_read(conv, "user")
    await db.commit()
    await svc.announce_receipts(conv, "read", ids)
    return Response(status_code=204)


@router.post("/images/presign", response_model=PresignUploadResponse)
async def presign_image(
    data: PresignImageRequest,
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PresignUploadResponse:
    svc = SupportService(db)
    if current_user.role in STAFF_ROLES:
        if not data.conversation_id:
            raise ForbiddenException("Name the conversation to attach a photo to.")
        conv = await svc.get(data.conversation_id)
    elif current_user.role in PEOPLE:
        conv = await svc.conversation_for(current_user.user_id)
    else:
        raise ForbiddenException("Your role cannot use support chat.")
    await db.commit()
    result = await StorageService().create_upload_url(
        prefix="support-chat", content_type=data.content_type,
        content_length=data.content_length, scope_id=str(conv.id),
    )
    return PresignUploadResponse(**result)


@router.get("/messages/{message_id}/image")
async def message_image(
    message_id: str, current_user: CurrentUser = Depends(get_current_user), db: AsyncSession = Depends(get_db)
) -> dict:
    """A short-lived link to the photo; only the thread's owner or staff may ask."""
    from sqlalchemy import select

    from core.exceptions import NotFoundException

    try:
        mid = uuid.UUID(message_id)
    except ValueError as exc:
        raise NotFoundException("Photo not found") from exc
    msg = (await db.execute(select(SupportMessage).where(SupportMessage.id == mid))).scalar_one_or_none()
    if msg is None or not msg.image_key:
        raise NotFoundException("Photo not found")
    conv = await SupportService(db).get(str(msg.conversation_id))
    if current_user.role not in STAFF_ROLES and str(conv.user_id) != current_user.user_id:
        raise ForbiddenException("Not your conversation.")
    if msg.internal and current_user.role not in STAFF_ROLES:
        raise ForbiddenException("Not your conversation.")
    return {"url": await StorageService().create_download_url(msg.image_key)}


# ── Staff side ────────────────────────────────────────────────────────────────

@staff_router.get("/conversations")
async def inbox(
    status: str | None = None,
    scope: str = "all",  # all | unassigned | mine
    current_user: CurrentUser = Depends(require_permission("support:view")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return {"items": await SupportService(db).inbox(status=status, scope=scope, staff_id=current_user.user_id)}


@staff_router.get("/by-user/{user_id}")
async def conversation_of_user(
    user_id: str,
    current_user: CurrentUser = Depends(require_permission("support:view")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """The thread of one person (for example a vendor, from their admin page); created if new."""
    svc = SupportService(db)
    conv = await svc.conversation_for(user_id)
    return await svc.conversation_dict(conv)


@staff_router.get("/by-vendor/{vendor_id}")
async def conversation_of_vendor(
    vendor_id: str,
    current_user: CurrentUser = Depends(require_permission("support:view")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """The thread of a vendor's owner, from the vendor's admin page; created if new."""
    from services.admin.service import AdminService

    vendor = await AdminService(db).get_vendor(vendor_id)
    svc = SupportService(db)
    conv = await svc.conversation_for(vendor.user_id)
    return await svc.conversation_dict(conv)


@staff_router.get("/conversations/{conversation_id}")
async def open_conversation(
    conversation_id: str,
    current_user: CurrentUser = Depends(require_permission("support:view")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    svc = SupportService(db)
    conv = await svc.get(conversation_id)
    return {
        "conversation": await svc.conversation_dict(conv),
        "messages": [message_dict(m) for m in await svc.messages(conv, staff=True)],
    }


@staff_router.post("/conversations/{conversation_id}/messages", status_code=201)
async def staff_send(
    conversation_id: str,
    data: SendMessageRequest,
    current_user: CurrentUser = Depends(require_permission("support:edit")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    svc = SupportService(db)
    conv = await svc.get(conversation_id)
    msg, created = await svc.post(
        conv, sender_id=current_user.user_id, sender_role="staff", body=data.body,
        image_key=data.image_key, client_id=data.client_id, internal=data.internal,
    )
    if created and not msg.internal:
        await svc.notify_user(conv, msg)
    out = message_dict(msg)
    await db.commit()
    if created:
        await svc.announce(conv, msg)
    return out


@staff_router.post("/conversations/{conversation_id}/read", status_code=204)
async def staff_read(
    conversation_id: str,
    current_user: CurrentUser = Depends(require_permission("support:edit")),
    db: AsyncSession = Depends(get_db),
) -> Response:
    svc = SupportService(db)
    conv = await svc.get(conversation_id)
    ids = await svc.mark_read(conv, "staff")
    await db.commit()
    await svc.announce_receipts(conv, "read", ids)
    return Response(status_code=204)


@staff_router.post("/conversations/{conversation_id}/claim")
async def claim(
    conversation_id: str,
    current_user: CurrentUser = Depends(require_permission("support:edit")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    svc = SupportService(db)
    conv = await svc.get(conversation_id)
    conv.assignee_id = uuid.UUID(current_user.user_id)
    out = await svc.conversation_dict(conv)
    await db.commit()
    from services.support.service import publish

    await publish({"type": "conversation", "conversation": out}, staff=True)
    return out


@staff_router.post("/conversations/{conversation_id}/status")
async def set_status(
    conversation_id: str,
    data: StatusRequest,
    current_user: CurrentUser = Depends(require_permission("support:edit")),
    db: AsyncSession = Depends(get_db),
) -> dict:
    svc = SupportService(db)
    conv = await svc.get(conversation_id)
    conv.status = data.status
    out = await svc.conversation_dict(conv)
    await db.commit()
    from services.support.service import publish

    await publish({"type": "conversation", "conversation": out}, staff=True)
    return out


@staff_router.put("/availability", status_code=204)
async def set_availability(
    data: AvailabilityRequest, current_user: CurrentUser = Depends(require_permission("support:edit"))
) -> Response:
    import redis.asyncio as aioredis

    r = aioredis.Redis(connection_pool=redis_pool)
    try:
        await (r.sadd if data.available else r.srem)(AVAILABLE_KEY, current_user.user_id)
    finally:
        await r.aclose()
    return Response(status_code=204)


# ── Realtime ──────────────────────────────────────────────────────────────────

@ws_router.websocket("/chat")
async def chat_socket(websocket: WebSocket) -> None:
    """One socket per device. A person receives their own thread; staff receive every thread.

    Server → client: message, conversation, delivered, read, typing.
    Client → server: {"type":"typing","conversation_id"?}, {"type":"ack","conversation_id"?,"ids":[…]},
    {"type":"ping"}. Sending and reading go over REST so nothing is lost if this drops."""
    import redis.asyncio as aioredis

    from core.exceptions import AuthException
    from core.session_guard import check_token

    token = websocket.cookies.get("avdan_token") or websocket.query_params.get("token")
    payload = decode_token(token) if token else None
    if not payload:
        await websocket.close(code=1008, reason="Authentication required")
        return
    uid, role = str(payload.get("sub")), normalize_role(str(payload.get("role")))
    redis = aioredis.Redis(connection_pool=redis_pool)
    try:
        await check_token(redis, payload)
    except AuthException:
        await websocket.close(code=1008, reason="Session ended")
        await redis.aclose()
        return
    is_staff = role in STAFF_ROLES
    if not is_staff and role not in PEOPLE:
        await websocket.close(code=1008, reason="Not available for this account")
        await redis.aclose()
        return

    await websocket.accept()
    channel = "chat:staff" if is_staff else f"chat:user:{uid}"
    pubsub = redis.pubsub()
    await pubsub.subscribe(channel)

    async def pump() -> None:
        async for message in pubsub.listen():
            if message["type"] != "message":
                continue
            try:
                await websocket.send_text(message["data"])
            except Exception:  # noqa: BLE001
                break

    async def handle(frame: dict) -> None:
        from services.support.service import publish

        kind = frame.get("type")
        if kind == "typing":
            async with AsyncSessionLocal() as db:
                svc = SupportService(db)
                conv = await (svc.get(frame["conversation_id"]) if is_staff else svc.conversation_for(uid))
                await db.commit()
            event = {"type": "typing", "conversation_id": str(conv.id),
                     "from": "staff" if is_staff else "user", "user_id": uid}
            await publish(event, user_id=conv.user_id, staff=True)
        elif kind == "ack":
            async with AsyncSessionLocal() as db:
                svc = SupportService(db)
                conv = await (svc.get(frame["conversation_id"]) if is_staff else svc.conversation_for(uid))
                ids = await svc.mark_delivered(conv, "staff" if is_staff else "user", [str(i) for i in list(frame.get("ids", []))[:100]])
                await db.commit()
            await svc.announce_receipts(conv, "delivered", ids)
        elif kind == "ping":
            await websocket.send_text(json.dumps({"type": "pong"}))

    async def receive() -> None:
        while True:
            try:
                raw = await websocket.receive_text()
            except WebSocketDisconnect:
                return
            except Exception:  # noqa: BLE001 - the socket is gone
                return
            try:
                await handle(json.loads(raw))
            except Exception:  # noqa: BLE001 - one bad frame must not end the chat
                logger.warning("support chat: dropped a bad frame", exc_info=True)

    tasks = [asyncio.create_task(pump()), asyncio.create_task(receive())]
    try:
        _done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    finally:
        for t in tasks:
            t.cancel()
        await pubsub.unsubscribe(channel)
        await pubsub.aclose()
        await redis.aclose()
