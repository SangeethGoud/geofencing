from datetime import datetime, timedelta

from fastapi import HTTPException
from pymongo.errors import PyMongoError

from app.routers import cluster


def _get_collection(name: str):
    if not cluster.mongo_client or not cluster.mongo_state["connected"]:
        raise HTTPException(status_code=400, detail="MongoDB is not connected. Connect MongoDB first from Cluster panel.")

    database = cluster.mongo_state.get("database")
    if not database:
        raise HTTPException(status_code=400, detail="MongoDB database is not configured.")

    return cluster.mongo_client[database][name]


def _next_numeric_id(collection) -> int:
    max_doc = collection.find_one(sort=[("id", -1)], projection={"id": 1})
    return int(max_doc.get("id", 0)) + 1 if max_doc else 1


def insert_customer_event(payload: dict) -> dict:
    upsert_customer(payload)

    collection = _get_collection("customer_events")
    event_doc = {
        "id": _next_numeric_id(collection),
        "customer_id": payload["customer_id"],
        "phone_number": payload.get("phone_number"),
        "lat": payload["lat"],
        "lng": payload["lng"],
        "source": payload.get("source", "live"),
        "event_time": datetime.utcnow(),
    }

    try:
        collection.insert_one(event_doc)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to store customer event: {exc}") from exc

    return event_doc


def upsert_customer(payload: dict) -> None:
    collection = _get_collection("customers")
    customer_id = str(payload.get("customer_id", "")).strip()
    if not customer_id:
        return

    update_doc = {
        "$set": {
            "customer_id": customer_id,
            "phone_number": payload.get("phone_number"),
            "last_location": {
                "lat": payload.get("lat"),
                "lng": payload.get("lng"),
            },
            "last_source": payload.get("source", "live"),
            "updated_at": datetime.utcnow(),
        },
        "$setOnInsert": {
            "id": _next_numeric_id(collection),
            "created_at": datetime.utcnow(),
        },
    }

    try:
        collection.update_one({"customer_id": customer_id}, update_doc, upsert=True)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to upsert customer: {exc}") from exc


def insert_offer_log(document: dict) -> None:
    collection = _get_collection("offer_logs")
    doc = {"id": _next_numeric_id(collection), **document, "created_at": datetime.utcnow()}
    try:
        collection.insert_one(doc)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to store offer log: {exc}") from exc


def count_recent_events(hours: int = 1) -> int:
    collection = _get_collection("customer_events")
    since = datetime.utcnow() - timedelta(hours=hours)
    return int(collection.count_documents({"event_time": {"$gte": since}}))


def count_all_events() -> int:
    return int(_get_collection("customer_events").count_documents({}))


def count_offer_logs() -> int:
    return int(_get_collection("offer_logs").count_documents({}))


def count_unique_customers() -> int:
    return int(_get_collection("customers").count_documents({}))


def list_customers(limit: int = 100) -> list[dict]:
    limit = max(1, min(limit, 500))
    collection = _get_collection("customers")
    docs = collection.find(
        {},
        {
            "_id": 0,
            "id": 1,
            "customer_id": 1,
            "phone_number": 1,
            "last_location": 1,
            "last_source": 1,
            "created_at": 1,
            "updated_at": 1,
        },
    ).sort("updated_at", -1).limit(limit)
    return list(docs)


def list_recent_events(hours: int = 12) -> list[dict]:
    collection = _get_collection("customer_events")
    since = datetime.utcnow() - timedelta(hours=hours)
    docs = collection.find(
        {"event_time": {"$gte": since}},
        {"lat": 1, "lng": 1, "event_time": 1},
    )
    return list(docs)
