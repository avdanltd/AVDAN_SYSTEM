from __future__ import annotations

import re
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from core.exceptions import AppError, NotFoundException
from services.categories.models import Category
from services.categories.schemas import CategoryCreate, CategoryUpdate


class CategoryService:
    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def list_categories(self, active_only: bool = True) -> list[Category]:
        q = select(Category).order_by(Category.sort_order, Category.name)
        if active_only:
            q = q.where(Category.active.is_(True))
        result = await self.db.execute(q)
        return list(result.scalars().all())

    async def get_by_slug(self, slug: str) -> Category:
        result = await self.db.execute(
            select(Category).where(Category.slug == slug, Category.active.is_(True))
        )
        cat = result.scalar_one_or_none()
        if not cat:
            raise NotFoundException("Category not found")
        return cat

    async def create(self, data: CategoryCreate) -> Category:
        slug = data.slug or self._slugify(data.name)
        await self._check_unique(name=data.name, slug=slug)
        parent_id = await self._validate_parent(data.parent_id, None)
        cat = Category(
            parent_id=parent_id,
            name=data.name,
            slug=slug,
            description=data.description,
            icon=data.icon,
            image_url=data.image_url or None,
            sort_order=data.sort_order,
            commission_percent=data.commission_percent,
        )
        self.db.add(cat)
        await self.db.flush()
        return cat

    async def update(self, category_id: str, data: CategoryUpdate) -> Category:
        import uuid
        result = await self.db.execute(
            select(Category).where(Category.id == uuid.UUID(category_id))
        )
        cat = result.scalar_one_or_none()
        if not cat:
            raise NotFoundException("Category not found")

        if data.name is not None:
            await self._check_unique(name=data.name, exclude_id=category_id)
            cat.name = data.name
        if data.slug is not None:
            slug = self._slugify(data.slug)
            await self._check_unique(slug=slug, exclude_id=category_id)
            cat.slug = slug
        # Sent as null (or "") to clear; left out to keep.
        if "description" in data.model_fields_set:
            cat.description = data.description or None
        if "icon" in data.model_fields_set:
            cat.icon = data.icon or None
        if "image_url" in data.model_fields_set:
            cat.image_url = data.image_url or None
        if data.sort_order is not None:
            cat.sort_order = data.sort_order
        if "commission_percent" in data.model_fields_set:
            cat.commission_percent = data.commission_percent
        if data.active is not None:
            cat.active = data.active
        if data.parent_id is not None:
            cat.parent_id = await self._validate_parent(data.parent_id or None, cat)

        return cat

    async def deactivate(self, category_id: str) -> None:
        import uuid
        result = await self.db.execute(
            select(Category).where(Category.id == uuid.UUID(category_id))
        )
        cat = result.scalar_one_or_none()
        if not cat:
            raise NotFoundException("Category not found")
        cat.active = False
        for child in (await self.db.execute(select(Category).where(Category.parent_id == cat.id))).scalars():
            child.active = False

    # ── Helpers ───────────────────────────────────────────────────────────────

    async def _validate_parent(self, parent_id: str | None, child: Category | None) -> uuid.UUID | None:
        """Categories nest one level: the parent must exist and be top-level itself, and a
        category that already has sub-categories can't become a sub-category."""
        if not parent_id:
            return None
        pid = uuid.UUID(parent_id)
        parent = (await self.db.execute(select(Category).where(Category.id == pid))).scalar_one_or_none()
        if not parent:
            raise NotFoundException("Parent category not found")
        if parent.parent_id is not None:
            raise AppError(400, "CATEGORY_TOO_DEEP", "Sub-categories can't have sub-categories of their own")
        if child is not None:
            if child.id == pid:
                raise AppError(400, "CATEGORY_PARENT_SELF", "A category can't be its own parent")
            has_children = (await self.db.execute(
                select(Category.id).where(Category.parent_id == child.id).limit(1)
            )).first()
            if has_children:
                raise AppError(
                    400, "CATEGORY_HAS_CHILDREN",
                    "This category has sub-categories, so it can't become one itself",
                )
        return pid

    def _slugify(self, text: str) -> str:
        return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "category"

    async def _check_unique(
        self,
        name: str | None = None,
        slug: str | None = None,
        exclude_id: str | None = None,
    ) -> None:
        import uuid

        if name:
            q = select(Category).where(Category.name == name)
            if exclude_id:
                q = q.where(Category.id != uuid.UUID(exclude_id))
            if (await self.db.execute(q)).scalar_one_or_none():
                raise AppError(409, "CATEGORY_NAME_TAKEN", f"Category '{name}' already exists")

        if slug:
            q = select(Category).where(Category.slug == slug)
            if exclude_id:
                q = q.where(Category.id != uuid.UUID(exclude_id))
            if (await self.db.execute(q)).scalar_one_or_none():
                raise AppError(409, "CATEGORY_SLUG_TAKEN", f"Slug '{slug}' already in use")
