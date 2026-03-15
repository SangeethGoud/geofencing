from datetime import datetime

from fastapi import APIRouter

from app.ai import dynamic_discount, recommend_offer
from app.event_repo import count_recent_events, insert_customer_event, insert_offer_log
from app.geofence import inside_geofence
from app.schemas import CustomerEventIn, EventProcessResult, TriggeredOffer
from app.sms import send_sms
from app.store_repo import list_stores as list_stores_mongo


router = APIRouter(prefix="/events", tags=["events"])


@router.post("/ingest", response_model=EventProcessResult)
async def ingest_event(payload: CustomerEventIn):
    event = insert_customer_event(payload.model_dump())

    stores = list_stores_mongo()
    matched_owned = []
    matched_competitors = []

    for store in stores:
        in_zone = inside_geofence(
            payload.lat,
            payload.lng,
            store.lat,
            store.lng,
            store.geofence_radius_m,
        )
        if not in_zone:
            continue
        if store.is_competitor:
            matched_competitors.append(store)
        else:
            matched_owned.append(store)

    recent_count = count_recent_events(1)

    offers: list[TriggeredOffer] = []

    for store in matched_owned:
        discount = dynamic_discount(base_discount=12, now=datetime.utcnow(), recent_event_count=recent_count)
        rec = recommend_offer(store.name, discount, competitor_mode=False)
        sent_via = await send_sms(payload.phone_number or "", rec["message"])

        insert_offer_log(
            {
                "customer_event_id": event["id"],
                "store_id": store.id,
                "offer_type": rec["offer_type"],
                "offer_message": rec["message"],
                "discount_percent": rec["discount_percent"],
                "sent_via": sent_via,
            }
        )

        offers.append(
            TriggeredOffer(
                store_id=store.id,
                store_name=store.name,
                offer_type=rec["offer_type"],
                discount_percent=rec["discount_percent"],
                message=rec["message"],
            )
        )

    if matched_competitors and not matched_owned:
        fallback_discount = dynamic_discount(base_discount=18, now=datetime.utcnow(), recent_event_count=recent_count)
        rec = recommend_offer("our nearby partner store", fallback_discount, competitor_mode=True)
        sent_via = await send_sms(payload.phone_number or "", rec["message"])

        insert_offer_log(
            {
                "customer_event_id": event["id"],
                "store_id": None,
                "offer_type": rec["offer_type"],
                "offer_message": rec["message"],
                "discount_percent": rec["discount_percent"],
                "sent_via": sent_via,
            }
        )

        offers.append(
            TriggeredOffer(
                store_id=None,
                store_name="Competitor zone",
                offer_type=rec["offer_type"],
                discount_percent=rec["discount_percent"],
                message=rec["message"],
            )
        )

    return EventProcessResult(
        event_id=event["id"],
        matched_stores=matched_owned,
        matched_competitors=matched_competitors,
        offers=offers,
    )
