from __future__ import annotations

from typing import Annotated

from pydantic import BaseModel, Field, StringConstraints

from core.address import StructuredAddressFields

HubName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=255)]


class QAInspectionResponse(BaseModel):
    id: str
    order_id: str
    agent_id: str
    hub_id: str
    result: str
    notes: str | None
    evidence_urls: list[str]
    created_at: str

    model_config = {"from_attributes": True}


class QAPassRequest(BaseModel):
    notes: str | None = Field(default=None, max_length=2000)


class QAFailRequest(BaseModel):
    notes: str = Field(min_length=1)
    evidence_urls: list[str] = Field(default_factory=list)


class HubAnalyticsResponse(BaseModel):
    hub_id: str
    hub_name: str
    period_days: int
    orders_processed: int
    qa_pass_count: int
    qa_fail_count: int
    qa_pass_rate_pct: float
    avg_dwell_minutes: float | None


class EvidenceUploadResponse(BaseModel):
    url: str
    filename: str


class HubResponse(BaseModel):
    id: str
    name: str
    active: bool
    capacity: int
    lat: float | None
    lng: float | None
    address: str | None = None
    street: str | None = None
    city: str | None = None
    lga: str | None = None
    state: str | None = None
    country: str | None = None
    landmark: str | None = None
    description: str | None = None


class CreateHubRequest(BaseModel):
    name: HubName
    capacity: int = Field(default=100, ge=1, le=1_000_000)
    lat: float | None = None
    lng: float | None = None


class UpdateMyHubRequest(StructuredAddressFields):
    """What a hub agent can fill in about their own hub. Send coordinates (e.g. from the device's
    location) or leave them out and send an address to have it looked up."""
    address: str | None = Field(default=None, max_length=500)
    description: str | None = Field(default=None, max_length=1000)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)


class AssignHubRequest(BaseModel):
    hub_id: str | None = None


class UpdateHubRequest(BaseModel):
    name: HubName
    capacity: int = Field(default=100, ge=1, le=1_000_000)


class IncomingDeliveryResponse(BaseModel):
    """A rider on the way to (or just arrived at) this hub with an order."""

    order_id: str
    status: str
    stage: str  # "to_vendor" | "to_hub" | "at_hub"
    vendor_name: str | None
    item_count: int
    rider_name: str | None
    rider_phone: str | None
    eta_seconds: int | None
    rider_lat: float | None
    rider_lng: float | None
    location_updated_at: str | None
