from datetime import datetime, timedelta

from fastapi import APIRouter

from app.event_repo import count_all_events, count_offer_logs, count_unique_customers, list_recent_events
from app.schemas import AnalyticsOverview
from app.store_repo import count_owned_stores


router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview", response_model=AnalyticsOverview)
def overview():
    total_events = count_all_events()
    triggered_offers = count_offer_logs()
    unique_customers = count_unique_customers()
    active_stores = count_owned_stores()

    events = list_recent_events(hours=12)

    bucket = {}
    for event in events:
        event_time = event.get("event_time")
        if not isinstance(event_time, datetime):
            continue
        key = event_time.strftime("%H:00")
        bucket[key] = bucket.get(key, 0) + 1

    hourly_traffic = [{"hour": key, "count": bucket[key]} for key in sorted(bucket.keys())]

    # Simple grid heatmap aggregation.
    cells = {}
    for event in events:
        lat = event.get("lat")
        lng = event.get("lng")
        if lat is None or lng is None:
            continue
        lat_key = round(float(lat), 3)
        lng_key = round(float(lng), 3)
        key = f"{lat_key}:{lng_key}"
        if key not in cells:
            cells[key] = {"lat": lat_key, "lng": lng_key, "weight": 0}
        cells[key]["weight"] += 1

    heatmap_points = sorted(cells.values(), key=lambda x: x["weight"], reverse=True)[:300]

    return AnalyticsOverview(
        total_events=total_events,
        triggered_offers=triggered_offers,
        unique_customers=unique_customers,
        active_stores=active_stores,
        hourly_traffic=hourly_traffic,
        heatmap_points=heatmap_points,
        updated_at=datetime.utcnow(),
    )
