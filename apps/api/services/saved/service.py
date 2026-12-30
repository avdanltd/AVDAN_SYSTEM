import uuid

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import NotFoundException, ValidationException
from services.saved.models import SavedItem, SavedKind
from services.vendor.models import Product, Vendor

_KINDS = {SavedKind.PRODUCT, SavedKind.VENDOR}
_LIMIT = 500  # per list; far above what anyone saves, stops a runaway client


def _uuid(value: str) -> uuid.UUID | None:
    try:
        return uuid.UUID(str(value))
    except ValueError:
        return None


class SavedService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def lists(self, user_id: str) -> dict[str, list[str]]:
        rows = (
            await self.db.execute(
                select(SavedItem.kind, SavedItem.target_id)
                .where(SavedItem.user_id == uuid.UUID(user_id))
                .order_by(SavedItem.created_at.desc(), SavedItem.id)
            )
        ).all()
        out: dict[str, list[str]] = {"products": [], "vendors": []}
        for kind, target in rows:
            out["products" if kind == SavedKind.PRODUCT else "vendors"].append(str(target))
        return out

    async def _existing(self, kind: str, ids: set[uuid.UUID]) -> set[uuid.UUID]:
        """Only ids that still point at a real product or store are kept, so junk never piles up."""
        if not ids:
            return set()
        model = Product if kind == SavedKind.PRODUCT else Vendor
        found = (await self.db.execute(select(model.id).where(model.id.in_(ids)))).scalars().all()
        return set(found)

    async def _add(self, user_id: uuid.UUID, kind: str, ids: list[uuid.UUID]) -> None:
        if not ids:
            return
        stmt = (
            pg_insert(SavedItem)
            .values([{"user_id": user_id, "kind": kind, "target_id": i} for i in ids])
            .on_conflict_do_nothing(constraint="uq_saved_user_kind_target")
        )
        await self.db.execute(stmt)

    async def merge(self, user_id: str, products: list[str], vendors: list[str]) -> dict[str, list[str]]:
        uid = uuid.UUID(user_id)
        for kind, raw in ((SavedKind.PRODUCT, products), (SavedKind.VENDOR, vendors)):
            parsed = [p for p in (_uuid(x) for x in raw[:_LIMIT]) if p is not None]
            keep = await self._existing(kind, set(parsed))
            # Oldest first, so the device's own order (newest first) is kept by created_at.
            ordered = [i for i in dict.fromkeys(reversed(parsed)) if i in keep]
            await self._add(uid, kind, ordered)
        await self.db.flush()
        return await self.lists(user_id)

    async def add(self, user_id: str, kind: str, target_id: str) -> None:
        if kind not in _KINDS:
            raise ValidationException("Unknown list.")
        tid = _uuid(target_id)
        if tid is None or tid not in await self._existing(kind, {tid}):
            raise NotFoundException("That item no longer exists.")
        await self._add(uuid.UUID(user_id), kind, [tid])
        await self.db.flush()

    async def remove(self, user_id: str, kind: str, target_id: str) -> None:
        if kind not in _KINDS:
            raise ValidationException("Unknown list.")
        tid = _uuid(target_id)
        if tid is None:
            return
        await self.db.execute(
            delete(SavedItem).where(
                SavedItem.user_id == uuid.UUID(user_id), SavedItem.kind == kind, SavedItem.target_id == tid
            )
        )
        await self.db.flush()
