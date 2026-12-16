from __future__ import annotations

from pydantic import BaseModel, Field


class LocationUpdate(BaseModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class AvailabilityUpdate(BaseModel):
    online: bool


class DeliverRequest(BaseModel):
    """The code the customer reads out at handover (see Order.delivery_code)."""

    code: str | None = Field(default=None, max_length=6)


class RiderResponse(BaseModel):
    id: str
    user_id: str
    name: str | None = None
    phone: str | None = None
    zone_id: str | None
    online: bool
    vehicle_type: str | None
    lat: float | None
    lng: float | None
    rating: float = 0
    review_count: int = 0

    model_config = {"from_attributes": True}


class AssignRiderRequest(BaseModel):
    rider_id: str | None = None  # if None, auto-picks nearest online rider
    reassign: bool = False  # must be set to replace a rider who is already on the order


class AssignRiderResponse(BaseModel):
    order_id: str
    rider_id: str
    message: str
