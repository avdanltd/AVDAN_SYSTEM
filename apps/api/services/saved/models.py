import uuid

from sqlalchemy import ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from models.base import BaseModel


class SavedKind:
    PRODUCT = "product"  # the wishlist
    VENDOR = "vendor"  # followed stores


class SavedItem(BaseModel):
    """One product a customer saved or one store they follow, held on the account so the website
    and the apps show the same lists. `target_id` is a product or vendor id by `kind`; it is not a
    foreign key because it points at two tables."""

    __tablename__ = "saved_items"
    __table_args__ = (
        UniqueConstraint("user_id", "kind", "target_id", name="uq_saved_user_kind_target"),
        Index("ix_saved_user_kind_created", "user_id", "kind", "created_at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(10), nullable=False)
    target_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), nullable=False)
