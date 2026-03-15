from datetime import datetime
import socket
from urllib.parse import quote_plus

from fastapi import APIRouter, HTTPException
from pymongo.errors import PyMongoError
from pymongo import MongoClient
from pydantic import BaseModel, Field

from app.seed import DEFAULT_STORES


router = APIRouter(prefix="/cluster", tags=["cluster"])


class ClusterConnectRequest(BaseModel):
    name: str = Field(..., min_length=1)
    host: str = Field(..., min_length=1)
    port: int = Field(5432, ge=1, le=65535)
    database: str = Field(..., min_length=1)
    username: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class ClusterStateResponse(BaseModel):
    connected: bool
    name: str
    host: str
    port: int
    database: str
    username: str
    masked_password: str
    message: str
    updated_at: datetime


cluster_state = {
    "connected": False,
    "name": "Not Connected",
    "host": "",
    "port": 5432,
    "database": "",
    "username": "",
    "masked_password": "",
    "message": "No cluster connection attempted yet.",
    "updated_at": datetime.utcnow(),
}

mongo_state = {
    "connected": False,
    "uri": "",
    "database": "",
    "collection": "",
    "message": "No MongoDB connection attempted yet.",
    "updated_at": datetime.utcnow(),
}

mongo_client: MongoClient | None = None


class MongoConnectRequest(BaseModel):
    uri: str = Field(..., min_length=1)
    database: str = Field(..., min_length=1)
    collection: str = Field(..., min_length=1)


class MongoStateResponse(BaseModel):
    connected: bool
    uri: str
    database: str
    collection: str
    message: str
    updated_at: datetime


class MongoInsertRequest(BaseModel):
    key: str = Field(..., min_length=1)
    value: str = Field(..., min_length=1)


class MongoDocumentResponse(BaseModel):
    id: str
    key: str
    value: str
    created_at: str


def mask_secret(value: str) -> str:
    if len(value) <= 2:
        return "*" * len(value)
    if len(value) <= 6:
        return value[0] + ("*" * (len(value) - 2)) + value[-1]
    return value[:2] + ("*" * (len(value) - 4)) + value[-2:]


def can_reach(host: str, port: int) -> tuple[bool, str]:
    try:
        with socket.create_connection((host, port), timeout=3):
            return True, "Cluster endpoint reachable."
    except OSError as exc:
        return False, f"Unable to reach cluster host: {exc}"


@router.post("/connect", response_model=ClusterStateResponse)
def connect_cluster(payload: ClusterConnectRequest):
    reachable, message = can_reach(payload.host, payload.port)

    cluster_state.update(
        {
            "connected": reachable,
            "name": payload.name,
            "host": payload.host,
            "port": payload.port,
            "database": payload.database,
            "username": payload.username,
            "masked_password": mask_secret(payload.password),
            "message": message,
            "updated_at": datetime.utcnow(),
        }
    )
    return ClusterStateResponse(**cluster_state)


@router.get("/current", response_model=ClusterStateResponse)
def get_current_cluster():
    return ClusterStateResponse(**cluster_state)


def mask_uri(uri: str) -> str:
    if "@" not in uri or "://" not in uri:
        return uri
    scheme, remainder = uri.split("://", 1)
    if "@" not in remainder:
        return uri
    _, host_part = remainder.split("@", 1)
    return f"{scheme}://***:***@{host_part}"


def normalize_mongo_uri(uri: str) -> str:
    if "://" not in uri or "@" not in uri:
        return uri

    scheme, remainder = uri.split("://", 1)
    creds, host_part = remainder.rsplit("@", 1)
    if ":" not in creds:
        return uri

    username, password = creds.split(":", 1)
    encoded_username = quote_plus(username)
    encoded_password = quote_plus(password)
    return f"{scheme}://{encoded_username}:{encoded_password}@{host_part}"


@router.post("/mongo/connect", response_model=MongoStateResponse)
def connect_mongo(payload: MongoConnectRequest):
    global mongo_client
    normalized_uri = normalize_mongo_uri(payload.uri)

    try:
        mongo_client = MongoClient(normalized_uri, serverSelectionTimeoutMS=5000)
        mongo_client.admin.command("ping")
        message = "MongoDB cluster connected."
        connected = True
    except Exception as exc:
        mongo_client = None
        message = f"MongoDB connection failed: {exc}"
        connected = False

    mongo_state.update(
        {
            "connected": connected,
            "uri": mask_uri(normalized_uri),
            "database": payload.database,
            "collection": payload.collection,
            "message": message,
            "updated_at": datetime.utcnow(),
        }
    )

    if connected:
        stores_collection = mongo_client[payload.database]["stores"]
        if stores_collection.count_documents({}) == 0:
            docs = []
            for idx, store in enumerate(DEFAULT_STORES, start=1):
                docs.append({"id": idx, **store})
            if docs:
                stores_collection.insert_many(docs)

    return MongoStateResponse(**mongo_state)


@router.post("/mongo/insert", response_model=MongoDocumentResponse)
def insert_mongo_doc(payload: MongoInsertRequest):
    if not mongo_client or not mongo_state["connected"]:
        raise HTTPException(status_code=400, detail="MongoDB is not connected.")

    document = {
        "key": payload.key,
        "value": payload.value,
        "created_at": datetime.utcnow().isoformat(),
    }

    collection = mongo_client[mongo_state["database"]][mongo_state["collection"]]
    try:
        inserted = collection.insert_one(document)
    except PyMongoError as exc:
        raise HTTPException(status_code=403, detail=f"MongoDB write failed: {exc}") from exc

    return MongoDocumentResponse(
        id=str(inserted.inserted_id),
        key=document["key"],
        value=document["value"],
        created_at=document["created_at"],
    )


@router.get("/mongo/documents", response_model=list[MongoDocumentResponse])
def list_mongo_docs(limit: int = 20):
    if not mongo_client or not mongo_state["connected"]:
        return []

    limit = max(1, min(limit, 100))
    collection = mongo_client[mongo_state["database"]][mongo_state["collection"]]
    try:
        docs = collection.find({}, {"key": 1, "value": 1, "created_at": 1}).sort("_id", -1).limit(limit)
        doc_list = list(docs)
    except PyMongoError as exc:
        raise HTTPException(status_code=403, detail=f"MongoDB read failed: {exc}") from exc

    return [
        MongoDocumentResponse(
            id=str(doc.get("_id")),
            key=str(doc.get("key", "")),
            value=str(doc.get("value", "")),
            created_at=str(doc.get("created_at", "")),
        )
        for doc in doc_list
    ]


@router.get("/mongo/current", response_model=MongoStateResponse)
def get_mongo_state():
    return MongoStateResponse(**mongo_state)
