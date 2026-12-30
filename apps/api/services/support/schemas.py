from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class SendMessageRequest(BaseModel):
    body: str | None = Field(default=None, max_length=2000)
    image_key: str | None = Field(default=None, max_length=300)
    client_id: str | None = Field(default=None, max_length=64, description="Idempotency key from the device")
    internal: bool = False  # staff only


class PresignImageRequest(BaseModel):
    content_type: Literal["image/jpeg", "image/png", "image/webp"]
    content_length: int = Field(gt=0)
    conversation_id: str | None = None  # staff name the chat; a person's own chat is implied


class StatusRequest(BaseModel):
    status: Literal["open", "waiting", "resolved"]


class AvailabilityRequest(BaseModel):
    available: bool
