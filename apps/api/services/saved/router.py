from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from core.dependencies import CurrentUser, require_role
from services.saved.schemas import MergeSavedRequest, SavedLists
from services.saved.service import SavedService

router = APIRouter()


@router.get("", response_model=SavedLists)
async def get_saved(
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> SavedLists:
    """The customer's wishlist (products) and followed stores, newest first."""
    return SavedLists(**await SavedService(db).lists(current_user.user_id))


@router.post("/merge", response_model=SavedLists)
async def merge_saved(
    data: MergeSavedRequest,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> SavedLists:
    """Add what this device held before sign-in to the account, and return the combined lists."""
    return SavedLists(**await SavedService(db).merge(current_user.user_id, data.products, data.vendors))


@router.put("/{kind}/{target_id}", status_code=204)
async def save_item(
    kind: str,
    target_id: str,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Save a product (`kind=product`) or follow a store (`kind=vendor`). Saving twice is harmless."""
    await SavedService(db).add(current_user.user_id, kind, target_id)
    return Response(status_code=204)


@router.delete("/{kind}/{target_id}", status_code=204)
async def unsave_item(
    kind: str,
    target_id: str,
    current_user: CurrentUser = Depends(require_role("customer")),
    db: AsyncSession = Depends(get_db),
) -> Response:
    await SavedService(db).remove(current_user.user_id, kind, target_id)
    return Response(status_code=204)
