"""An optional picture per category, managed by admin (falls back to the storefront's bundled art)."""
import sqlalchemy as sa
from alembic import op

revision = "0039"
down_revision = "0038"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("categories", sa.Column("image_url", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("categories", "image_url")
