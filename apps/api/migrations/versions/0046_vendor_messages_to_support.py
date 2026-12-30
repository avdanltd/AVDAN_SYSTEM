"""Move each vendor's admin messages into their support chat thread, so a vendor has one
conversation with AVDAN. Copies only (the old table stays); safe to run twice."""
import sqlalchemy as sa
from alembic import op

revision = "0046"
down_revision = "0045"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    # one conversation per vendor owner that has messages
    conn.execute(sa.text("""
        INSERT INTO support_conversations (id, user_id, status, last_message_at, last_message_preview)
        SELECT gen_random_uuid(), v.user_id, 'waiting', max(m.created_at), NULL
        FROM vendor_messages m JOIN vendors v ON v.id = m.vendor_id
        GROUP BY v.user_id
        ON CONFLICT (user_id) DO NOTHING
    """))
    conn.execute(sa.text("""
        INSERT INTO support_messages
            (id, conversation_id, sender_id, sender_role, body, internal, client_id,
             delivered_at, read_at, created_at, updated_at)
        SELECT gen_random_uuid(), c.id, m.sender_id,
               CASE WHEN m.sender_role = 'admin' THEN 'staff' ELSE 'user' END,
               m.body, false, 'legacy-' || m.id::text, m.read_at, m.read_at, m.created_at, m.created_at
        FROM vendor_messages m
        JOIN vendors v ON v.id = m.vendor_id
        JOIN support_conversations c ON c.user_id = v.user_id
        ON CONFLICT (conversation_id, client_id) DO NOTHING
    """))
    # status, last message and first staff reply follow from the copied messages
    conn.execute(sa.text("""
        UPDATE support_conversations c SET
            last_message_at = l.created_at,
            last_message_preview = left(l.body, 160),
            status = CASE WHEN l.sender_role = 'user' THEN 'open' ELSE 'waiting' END,
            first_staff_reply_at = (
                SELECT min(created_at) FROM support_messages s
                WHERE s.conversation_id = c.id AND s.sender_role = 'staff')
        FROM (
            SELECT DISTINCT ON (conversation_id) conversation_id, created_at, sender_role, body
            FROM support_messages WHERE client_id LIKE 'legacy-%'
            ORDER BY conversation_id, created_at DESC
        ) l
        WHERE l.conversation_id = c.id
    """))


def downgrade() -> None:
    op.get_bind().execute(sa.text("DELETE FROM support_messages WHERE client_id LIKE 'legacy-%'"))
