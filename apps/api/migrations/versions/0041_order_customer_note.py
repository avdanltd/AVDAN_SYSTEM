"""Optional customer note to the seller on an order (max 300 chars), separate from the rider's
delivery notes, which vendors never see."""
import sqlalchemy as sa
from alembic import op

revision = "0041"
down_revision = "0040"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("customer_note", sa.String(length=300), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "customer_note")
