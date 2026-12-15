"""Vendor daily routine check: when it was last confirmed, and when it was put off until."""
import sqlalchemy as sa
from alembic import op

revision = "0037"
down_revision = "0036"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("vendors", sa.Column("routine_check_confirmed_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("vendors", sa.Column("routine_check_snoozed_until", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("vendors", "routine_check_snoozed_until")
    op.drop_column("vendors", "routine_check_confirmed_at")
