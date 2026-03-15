from fastapi import APIRouter, Query

from app.event_repo import list_customers


router = APIRouter(prefix="/customers", tags=["customers"])


@router.get("")
def get_customers(limit: int = Query(default=100, ge=1, le=500)):
    return list_customers(limit)
