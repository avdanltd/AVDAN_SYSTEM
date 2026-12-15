"""Colours, a price per size or unit, and the colour a customer ordered."""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0038"
down_revision = "0037"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("products", sa.Column("colors", postgresql.JSONB(), nullable=False, server_default="[]"))
    op.add_column("products", sa.Column("variant_stock", postgresql.JSONB(), nullable=False, server_default="{}"))
    op.add_column("products", sa.Column("size_prices", postgresql.JSONB(), nullable=False, server_default="{}"))
    op.add_column("order_items", sa.Column("color", sa.String(24), nullable=True))
    op.alter_column("order_items", "size", type_=sa.String(16), existing_type=sa.String(8), existing_nullable=True)


def downgrade() -> None:
    op.alter_column("order_items", "size", type_=sa.String(8), existing_type=sa.String(16), existing_nullable=True)
    op.drop_column("order_items", "color")
    op.drop_column("products", "size_prices")
    op.drop_column("products", "variant_stock")
    op.drop_column("products", "colors")
