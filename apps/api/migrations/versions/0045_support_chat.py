"""Support chat: one conversation per person and its messages. Additive."""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0045"
down_revision = "0044"
branch_labels = None
depends_on = None

_ts = lambda: [  # noqa: E731
    sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
]


def upgrade() -> None:
    op.create_table(
        "support_conversations",
        sa.Column("id", postgresql.UUID(as_uuid=True), server_default=sa.func.gen_random_uuid(), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(12), nullable=False, server_default="open"),
        sa.Column("assignee_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("last_message_at", sa.DateTime(timezone=True)),
        sa.Column("last_message_preview", sa.String(160)),
        sa.Column("first_staff_reply_at", sa.DateTime(timezone=True)),
        sa.Column("rating", sa.Integer()),
        *_ts(),
        sa.UniqueConstraint("user_id", name="uq_support_conversation_user"),
    )
    op.create_index("ix_support_conv_status_last", "support_conversations", ["status", "last_message_at"])
    op.create_table(
        "support_messages",
        sa.Column("id", postgresql.UUID(as_uuid=True), server_default=sa.func.gen_random_uuid(), primary_key=True),
        sa.Column("conversation_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("support_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sender_role", sa.String(6), nullable=False),
        sa.Column("body", sa.Text()),
        sa.Column("image_key", sa.String(300)),
        sa.Column("internal", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("client_id", sa.String(64)),
        sa.Column("delivered_at", sa.DateTime(timezone=True)),
        sa.Column("read_at", sa.DateTime(timezone=True)),
        *_ts(),
        sa.UniqueConstraint("conversation_id", "client_id", name="uq_support_message_client"),
    )
    op.create_index("ix_support_msg_conv_created", "support_messages", ["conversation_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_support_msg_conv_created", table_name="support_messages")
    op.drop_table("support_messages")
    op.drop_index("ix_support_conv_status_last", table_name="support_conversations")
    op.drop_table("support_conversations")
