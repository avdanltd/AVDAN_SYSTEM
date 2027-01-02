"""Audit log: who (role), why (reason), what it was about (label), and money details.

All columns are new and nullable, so the existing rows stay as they are. The table remains
append-only."""
import sqlalchemy as sa
from alembic import op

revision = "0048"
down_revision = "0047"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("audit_log", sa.Column("actor_role", sa.String(20), nullable=True))
    op.add_column("audit_log", sa.Column("reason", sa.Text(), nullable=True))
    op.add_column("audit_log", sa.Column("target_label", sa.String(200), nullable=True))
    op.add_column("audit_log", sa.Column("amount_kobo", sa.BigInteger(), nullable=True))
    op.add_column("audit_log", sa.Column("reference", sa.String(100), nullable=True))
    op.create_index("ix_audit_log_created_at", "audit_log", ["created_at"])
    op.create_index("ix_audit_log_action", "audit_log", ["action"])


def downgrade() -> None:
    op.drop_index("ix_audit_log_action", table_name="audit_log")
    op.drop_index("ix_audit_log_created_at", table_name="audit_log")
    for col in ("reference", "amount_kobo", "target_label", "reason", "actor_role"):
        op.drop_column("audit_log", col)
