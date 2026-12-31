from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.permissions import require_permission, require_role_or_permission
from core.sizes import size_type
from services.categories.schemas import (
    CategoryCommission,
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
)
from services.categories.service import CategoryService
from services.vendor.pricing import default_rate

router = APIRouter()


def _out(cat: object, parent_name: str | None = None) -> CategoryResponse:
    from services.categories.models import Category
    c: Category = cat  # type: ignore[assignment]
    return CategoryResponse(
        id=str(c.id),
        name=c.name,
        slug=c.slug,
        description=c.description,
        icon=c.icon,
        image_url=c.image_url,
        parent_id=str(c.parent_id) if c.parent_id else None,
        sort_order=c.sort_order,
        active=c.active,
        size_type=size_type(c.name, parent_name),
    )


# ── Public ────────────────────────────────────────────────────────────────────

@router.get("", response_model=list[CategoryResponse])
async def list_categories(db: AsyncSession = Depends(get_db)) -> list[CategoryResponse]:
    svc = CategoryService(db)
    cats = await svc.list_categories(active_only=True)
    names = {c.id: c.name for c in cats}
    return [_out(c, names.get(c.parent_id)) for c in cats]


@router.get("/commissions", response_model=list[CategoryCommission],
            dependencies=[Depends(require_role_or_permission(("vendor",), "categories:view"))])
async def list_commissions(db: AsyncSession = Depends(get_db)) -> list[CategoryCommission]:
    """AVDAN's commission per category. Not part of the public list: customers have no use for it."""
    cats = await CategoryService(db).list_categories(active_only=False)
    by_id = {c.id: c for c in cats}
    fallback = await default_rate(db)
    out = []
    for c in cats:
        parent = by_id.get(c.parent_id) if c.parent_id else None
        inherited = parent.commission_percent if parent is not None else None
        percent = next((p for p in (c.commission_percent, inherited) if p is not None), fallback)
        out.append(CategoryCommission(category_id=str(c.id), own_percent=c.commission_percent, percent=percent))
    return out


# ── Admin ─────────────────────────────────────────────────────────────────────

@router.post("", response_model=CategoryResponse, status_code=201,
             dependencies=[Depends(require_permission("categories:edit"))])
async def create_category(
    data: CategoryCreate,
    db: AsyncSession = Depends(get_db),
) -> CategoryResponse:
    svc = CategoryService(db)
    cat = await svc.create(data)
    return _out(cat)


@router.patch("/{category_id}", response_model=CategoryResponse,
              dependencies=[Depends(require_permission("categories:edit"))])
async def update_category(
    category_id: str,
    data: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
) -> CategoryResponse:
    svc = CategoryService(db)
    cat = await svc.update(category_id, data)
    return _out(cat)


@router.delete("/{category_id}", status_code=204,
               dependencies=[Depends(require_permission("categories:edit"))])
async def deactivate_category(
    category_id: str,
    db: AsyncSession = Depends(get_db),
) -> None:
    svc = CategoryService(db)
    await svc.deactivate(category_id)
