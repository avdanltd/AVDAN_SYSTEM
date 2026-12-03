"""shoe sizes on products and order items

Revision ID: 0034
Revises: 0033
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0034"
down_revision = "0033"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "products",
        sa.Column("sizes", postgresql.JSONB(), nullable=False, server_default="[]"),
    )
    op.add_column("order_items", sa.Column("size", sa.String(length=8), nullable=True))


def downgrade() -> None:
    op.drop_column("order_items", "size")
    op.drop_column("products", "sizes")
