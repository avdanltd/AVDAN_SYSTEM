"""One place to write the audit trail (`audit_log`, append-only) so every admin / account action is
recorded the same way. The row is added to the caller's session, so it commits or rolls back with
the action itself."""
from __future__ import annotations

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from core.dependencies import current_actor
from services.analytics.models import AuditLog


def record_audit(
    db: AsyncSession,
    actor_id: str | uuid.UUID,
    action: str,
    target_type: str,
    target_id: str | uuid.UUID | None = None,
    before: dict | None = None,
    after: dict | None = None,
    *,
    reason: str | None = None,
    target_label: str | None = None,
    amount_kobo: int | None = None,
    reference: str | None = None,
) -> None:
    """Add an audit row. `reason` is the note the person had to write; `target_label` names what the
    action was about (a vendor's name, an order number) so the log reads without lookups; money
    actions add `amount_kobo` and the transaction `reference`. The actor's role is taken from the
    current request."""
    actor = current_actor.get()
    role = actor[1] if actor and actor[0] == str(actor_id) else None
    db.add(AuditLog(
        actor_id=uuid.UUID(str(actor_id)),
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id is not None else None,
        before=before,
        after=after,
        actor_role=role,
        reason=(reason or "").strip() or None,
        target_label=(target_label or "")[:200] or None,
        amount_kobo=amount_kobo,
        reference=(reference or "").strip()[:100] or None,
    ))
