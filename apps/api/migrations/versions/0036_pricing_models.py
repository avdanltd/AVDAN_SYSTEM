"""Commission per category, and a pricing model per product."""
import sqlalchemy as sa
from alembic import op

revision = "0036"
down_revision = "0035"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("categories", sa.Column("commission_percent", sa.Integer(), nullable=True))
    op.add_column("products", sa.Column("pricing_model", sa.String(12), nullable=False, server_default="MARKUP"))
    op.add_column("products", sa.Column("commission_percent", sa.Integer(), nullable=True))


def downgrade() -> None:
    op.drop_column("products", "commission_percent")
    op.drop_column("products", "pricing_model")
    op.drop_column("categories", "commission_percent")
