from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class CategoryResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: str | None
    icon: str | None
    image_url: str | None = None
    parent_id: str | None = None
    sort_order: int
    active: bool
    # Footwear and clothing: vendors enter stock per size when listing a product here.
    size_type: Literal["shoe", "clothing"] | None = None

    model_config = {"from_attributes": True}

    @field_validator("id", "parent_id", mode="before")
    @classmethod
    def uuid_to_str(cls, v: object) -> str | None:
        return None if v is None else str(v)


class CategoryCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = None
    icon: str | None = Field(default=None, max_length=50)
    image_url: str | None = Field(default=None, max_length=500)
    parent_id: str | None = None
    sort_order: int = Field(default=0, ge=0)
    commission_percent: int | None = Field(default=None, ge=0, le=90)

    @field_validator("slug", mode="before")
    @classmethod
    def derive_slug(cls, v: str | None, info: object) -> str:
        if v:
            return re.sub(r"[^a-z0-9]+", "-", v.lower()).strip("-")
        return ""


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    slug: str | None = Field(default=None, max_length=100)
    description: str | None = None
    icon: str | None = Field(default=None, max_length=50)
    image_url: str | None = Field(default=None, max_length=500)
    sort_order: int | None = Field(default=None, ge=0)
    active: bool | None = None
    # "" clears the parent (makes it top-level again).
    parent_id: str | None = None
    # Sent as null to go back to inheriting; left out to leave it alone.
    commission_percent: int | None = Field(default=None, ge=0, le=90)


class CategoryCommission(BaseModel):
    category_id: str
    own_percent: int | None  # set on this category itself
    percent: int  # what applies: own, else the parent's, else the platform default
