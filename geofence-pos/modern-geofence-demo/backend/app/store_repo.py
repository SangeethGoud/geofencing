from typing import List

from fastapi import HTTPException
from pymongo.errors import PyMongoError

from app.routers import cluster
from app.schemas import StoreCreate, StoreRead
from app.seed import DEFAULT_STORES


def _get_stores_collection():
    if not cluster.mongo_client or not cluster.mongo_state["connected"]:
        raise HTTPException(status_code=400, detail="MongoDB is not connected. Connect MongoDB first from Cluster panel.")

    database = cluster.mongo_state.get("database")
    if not database:
        raise HTTPException(status_code=400, detail="MongoDB database is not configured.")

    return cluster.mongo_client[database]["stores"]


def ensure_seeded() -> None:
    collection = _get_stores_collection()
    if collection.count_documents({}) > 0:
        return

    docs = []
    for idx, store in enumerate(DEFAULT_STORES, start=1):
        docs.append({"id": idx, **store})

    if docs:
        collection.insert_many(docs)


def _next_numeric_id(collection) -> int:
    max_doc = collection.find_one(sort=[("id", -1)], projection={"id": 1})
    return int(max_doc.get("id", 0)) + 1 if max_doc else 1


def _normalize_store_doc(collection, doc: dict, fallback_id: int) -> StoreRead | None:
    normalized = dict(doc)
    raw_id = normalized.get("id")

    if raw_id is None:
        normalized["id"] = fallback_id
        if "_id" in normalized:
            collection.update_one({"_id": normalized["_id"]}, {"$set": {"id": fallback_id}})
    else:
        try:
            normalized["id"] = int(raw_id)
        except (TypeError, ValueError):
            normalized["id"] = fallback_id
            if "_id" in normalized:
                collection.update_one({"_id": normalized["_id"]}, {"$set": {"id": fallback_id}})

    normalized.setdefault("name", "Unnamed Store")
    normalized.setdefault("category", "General")
    normalized.setdefault("geofence_radius_m", 100)
    normalized.setdefault("is_competitor", False)

    # If essential coordinates are missing, this record cannot be mapped/geofenced.
    if normalized.get("lat") is None or normalized.get("lng") is None:
        return None

    normalized.pop("_id", None)

    try:
        return StoreRead.model_validate(normalized)
    except Exception:
        return None


def list_stores() -> List[StoreRead]:
    collection = _get_stores_collection()
    ensure_seeded()

    docs = list(collection.find({}))
    next_id = _next_numeric_id(collection)
    stores: List[StoreRead] = []

    for doc in docs:
        store = _normalize_store_doc(collection, doc, next_id)
        if store is None:
            continue
        stores.append(store)
        next_id = max(next_id, store.id + 1)

    return sorted(stores, key=lambda x: (x.is_competitor, x.name.lower()))


def create_store(payload: StoreCreate) -> StoreRead:
    collection = _get_stores_collection()

    # Keep numeric IDs so existing APIs and offer logs remain stable.
    next_id = _next_numeric_id(collection)

    doc = {"id": next_id, **payload.model_dump()}
    try:
        collection.insert_one(doc)
    except PyMongoError as exc:
        raise HTTPException(status_code=500, detail=f"Failed to store in MongoDB: {exc}") from exc

    return StoreRead.model_validate(doc)


def get_store_by_id(store_id: int) -> StoreRead | None:
    collection = _get_stores_collection()
    doc = collection.find_one({"id": store_id}, {"_id": 0})
    if not doc:
        return None
    return StoreRead.model_validate(doc)


def count_owned_stores() -> int:
    collection = _get_stores_collection()
    ensure_seeded()
    return int(collection.count_documents({"is_competitor": False}))
