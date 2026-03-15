from datetime import datetime

from fastapi import APIRouter, Query

from app.ai import dynamic_discount, recommend_offer
from app.event_repo import count_recent_events
from app.store_repo import get_store_by_id, list_stores as list_stores_mongo


router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("")
def get_recommendation(store_id: int | None = Query(default=None)):
    store = None
    if store_id is not None:
        store = get_store_by_id(store_id)
    if store is None:
        stores = list_stores_mongo()
        store = next((item for item in stores if not item.is_competitor), None)

    recent_count = count_recent_events(1)

    discount = dynamic_discount(15, datetime.utcnow(), recent_count)
    recommendation = recommend_offer(store.name if store else "Our Store", discount)

    return {
        "store_id": store.id if store else None,
        "store_name": store.name if store else "Our Store",
        "recommended_offer": recommendation,
        "recent_demand": recent_count,
        "logic": {
            "smart_timing": "time-of-day multiplier",
            "dynamic_discount": "demand-aware discount",
        },
    }
