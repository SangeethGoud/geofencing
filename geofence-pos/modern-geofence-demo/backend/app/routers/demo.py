import random

from fastapi import APIRouter

from app.routers.events import ingest_event
from app.schemas import CustomerEventIn, DemoRunRequest
from app.store_repo import list_stores as list_stores_mongo


router = APIRouter(prefix="/demo", tags=["demo"])


def jitter(lat: float, lng: float) -> tuple[float, float]:
    return (
        lat + random.uniform(-0.0014, 0.0014),
        lng + random.uniform(-0.0014, 0.0014),
    )


@router.post("/run")
async def run_demo(payload: DemoRunRequest):
    stores = list_stores_mongo()
    if not stores:
        return {"processed": 0, "offers": 0}

    total_offers = 0
    for i in range(payload.steps):
        target = random.choice(stores)
        lat, lng = jitter(target.lat, target.lng)
        result = await ingest_event(
            CustomerEventIn(
                customer_id=f"demo-customer-{i % 20}",
                phone_number=None,
                lat=lat,
                lng=lng,
                source="demo",
            )
        )
        total_offers += len(result.offers)

    return {"processed": payload.steps, "offers": total_offers}
