import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from models.base import BaseModel


class ConversationStatus:
    OPEN = "open"  # the customer is waiting for AVDAN
    WAITING = "waiting"  # AVDAN replied; waiting on the customer
    RESOLVED = "resolved"  # closed; reopens when the person writes again


class SupportConversation(BaseModel):
    """One support thread per person (customer, vendor, rider or hub). Staff share one inbox:
    `assignee_id` is who has claimed it, null while it sits in the unassigned queue."""

    __tablename__ = "support_conversations"
    __table_args__ = (
        UniqueConstraint("user_id", name="uq_support_conversation_user"),
        Index("ix_support_conv_status_last", "status", "last_message_at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(12), nullable=False, default=ConversationStatus.OPEN)
    assignee_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_message_preview: Mapped[str | None] = mapped_column(String(160), nullable=True)
    first_staff_reply_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)


class SupportMessage(BaseModel):
    """One message. `sender_role` is 'user' or 'staff'. Ticks: sent = row exists, delivered =
    `delivered_at` (the other side's app received it), read = `read_at` (they opened the thread)."""

    __tablename__ = "support_messages"
    __table_args__ = (
        UniqueConstraint("conversation_id", "client_id", name="uq_support_message_client"),
        Index("ix_support_msg_conv_created", "conversation_id", "created_at"),
    )

    conversation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("support_conversations.id", ondelete="CASCADE"), nullable=False
    )
    sender_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    sender_role: Mapped[str] = mapped_column(String(6), nullable=False)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    image_key: Mapped[str | None] = mapped_column(String(300), nullable=True)
    internal: Mapped[bool] = mapped_column(nullable=False, default=False)  # staff-only note
    client_id: Mapped[str | None] = mapped_column(String(64), nullable=True)  # de-dupes retries
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
