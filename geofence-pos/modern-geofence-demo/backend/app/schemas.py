from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class StoreBase(BaseModel):
    name: str
    category: str
    lat: float
    lng: float
    geofence_radius_m: int = 100
    is_competitor: bool = False


class StoreCreate(StoreBase):
    pass


class StoreRead(StoreBase):
    id: int

    class Config:
        from_attributes = True


class CustomerEventIn(BaseModel):
    customer_id: str = Field(..., min_length=1)
    phone_number: str | None = None
    lat: float
    lng: float
    source: Literal["live", "demo"] = "live"


class TriggeredOffer(BaseModel):
    store_id: int | None
    store_name: str
    offer_type: str
    discount_percent: int
    message: str


class EventProcessResult(BaseModel):
    event_id: int
    matched_stores: list[StoreRead]
    matched_competitors: list[StoreRead]
    offers: list[TriggeredOffer]


class DemoRunRequest(BaseModel):
    steps: int = Field(15, ge=1, le=500)


class AnalyticsOverview(BaseModel):
    total_events: int
    triggered_offers: int
    unique_customers: int
    active_stores: int
    hourly_traffic: list[dict]
    heatmap_points: list[dict]
    updated_at: datetime
