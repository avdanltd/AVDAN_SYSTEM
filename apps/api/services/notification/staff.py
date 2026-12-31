"""In-app alerts for staff (for example "a vendor was suspended" to every Super Admin)."""
from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from services.auth.models import User
from services.notification.models import Notification


async def notify_roles(
    db: AsyncSession,
    roles: list[str] | tuple[str, ...],
    type: str,
    title: str,
    body: str,
    data: dict | None = None,
    exclude_user_id: str | None = None,
) -> int:
    """Add an in-app notification for every active person holding one of `roles`, except
    `exclude_user_id` (the person who did the thing). Returns how many were notified. Added to the
    caller's session, so it commits with the action."""
    query = select(User.id).where(User.role.in_(list(roles)), User.status == "active")
    if exclude_user_id:
        query = query.where(User.id != uuid.UUID(exclude_user_id))
    now = datetime.now(UTC)
    ids = (await db.execute(query)).scalars().all()
    for uid in ids:
        db.add(Notification(
            user_id=uid, type=type, channel="in_app", sent_at=now,
            content={"title": title, "body": body, **(data or {})},
        ))
    return len(ids)
