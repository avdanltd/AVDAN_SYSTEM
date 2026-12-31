from __future__ import annotations

from pydantic import BaseModel


class OverviewResponse(BaseModel):
    active_orders: int
    riders_online: int
    revenue_today_kobo: int
    released_revenue_today_kobo: int = 0  # by release event, Lagos day
    gmv_today_kobo: int
    gmv_total_kobo: int = 0
    orders_today: int
    pending_disputes: int


class OrderVolumePoint(BaseModel):
    period: str
    order_count: int
    volume_kobo: int
    released_revenue_kobo: int = 0  # AVDAN earnings released in this bucket


class OrderVolumeResponse(BaseModel):
    period_type: str
    data: list[OrderVolumePoint]
    released_revenue_kobo: int = 0  # total over `data`


class VendorAnalyticsResponse(BaseModel):
    vendor_id: str
    total_orders: int
    active_orders: int
    completed_orders: int
    total_revenue_kobo: int
    pending_release_kobo: int
    commission_rate: float
    rejection_count: int
    rejection_rate_pct: float


class PlatformConfigResponse(BaseModel):
    config: dict


class UpdateConfigRequest(BaseModel):
    updates: dict


class AuditLogEntryResponse(BaseModel):
    id: str
    admin_id: str
    actor_name: str | None = None  # name, else email, of whoever did it
    action: str
    resource: str
    resource_id: str | None
    metadata: dict | None  # what it became (the "after")
    before: dict | None = None
    actor_role: str | None = None
    actor_role_label: str | None = None
    reason: str | None = None
    target_label: str | None = None
    amount_kobo: int | None = None
    reference: str | None = None
    created_at: str


class PaginatedAuditLogResponse(BaseModel):
    items: list[AuditLogEntryResponse]
    total: int
    page: int
    page_size: int
