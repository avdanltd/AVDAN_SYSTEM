"""Vendors can be deleted without losing their history: a soft delete a Super Admin can undo.

`deleted_at` is set when a vendor is deleted (status becomes "deleted"); restoring clears it."""
import sqlalchemy as sa
from alembic import op

revision = "0049"
down_revision = "0048"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("vendors", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    # A deleted vendor goes back to suspended so the column can go without orphaning a status.
    op.execute("UPDATE vendors SET status = 'suspended' WHERE status = 'deleted'")
    op.drop_column("vendors", "deleted_at")
