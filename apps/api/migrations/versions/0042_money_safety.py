"""Money safety: the transfer recipient a withdrawal was requested for, and the amount refunded
from an escrow. Both additive and nullable."""
import sqlalchemy as sa
from alembic import op

revision = "0042"
down_revision = "0041"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("payout_requests", sa.Column("recipient_code", sa.String(length=100), nullable=True))
    op.add_column("escrow_transactions", sa.Column("refunded_amount_kobo", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("escrow_transactions", "refunded_amount_kobo")
    op.drop_column("payout_requests", "recipient_code")
