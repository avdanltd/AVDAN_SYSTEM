"""Saved items: the customer's wishlist and followed stores, held on the account so the website and
the apps show the same lists (they were device-only). Additive."""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0044"
down_revision = "0043"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "saved_items",
        sa.Column("id", postgresql.UUID(as_uuid=True), server_default=sa.func.gen_random_uuid(), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(length=10), nullable=False),
        sa.Column("target_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("user_id", "kind", "target_id", name="uq_saved_user_kind_target"),
    )
    op.create_index("ix_saved_user_kind_created", "saved_items", ["user_id", "kind", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_saved_user_kind_created", table_name="saved_items")
    op.drop_table("saved_items")
