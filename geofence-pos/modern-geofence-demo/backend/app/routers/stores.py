import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.schemas import StoreCreate, StoreRead
from app.store_repo import ensure_seeded
from app.store_repo import create_store as create_store_mongo
from app.store_repo import list_stores as list_stores_mongo
from app.routers import cluster


router = APIRouter(prefix="/stores", tags=["stores"])


@router.get("", response_model=list[StoreRead])
def list_stores():
    return list_stores_mongo()


@router.post("", response_model=StoreRead)
def create_store(payload: StoreCreate):
    return create_store_mongo(payload)


@router.websocket("/ws")
async def stream_stores(websocket: WebSocket):
    await websocket.accept()

    try:
        # Send initial snapshot as soon as client connects.
        stores = [item.model_dump() for item in list_stores_mongo()]
        await websocket.send_json({"type": "stores_snapshot", "stores": stores})

        if not cluster.mongo_client or not cluster.mongo_state["connected"]:
            await websocket.send_json(
                {
                    "type": "warning",
                    "message": "MongoDB is not connected. Live sync is unavailable.",
                }
            )
            await websocket.close(code=1011)
            return

        database = cluster.mongo_state["database"]
        collection = cluster.mongo_client[database]["stores"]
        ensure_seeded()

        with collection.watch(full_document="updateLookup") as stream:
            while True:
                await asyncio.to_thread(next, stream)
                stores = [item.model_dump() for item in list_stores_mongo()]
                await websocket.send_json({"type": "stores_snapshot", "stores": stores})

    except WebSocketDisconnect:
        return
    except Exception as exc:
        await websocket.send_json({"type": "error", "message": f"Store stream failed: {exc}"})
        await websocket.close(code=1011)
