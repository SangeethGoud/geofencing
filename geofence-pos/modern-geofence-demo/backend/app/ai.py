from datetime import datetime


def smart_timing_multiplier(now: datetime) -> float:
    hour = now.hour
    if 7 <= hour <= 10:
        return 1.2
    if 12 <= hour <= 14:
        return 1.3
    if 18 <= hour <= 21:
        return 1.35
    if 22 <= hour or hour <= 5:
        return 0.8
    return 1.0


def demand_multiplier(recent_event_count: int) -> float:
    if recent_event_count > 100:
        return 0.75
    if recent_event_count > 60:
        return 0.85
    if recent_event_count < 20:
        return 1.25
    return 1.0


def dynamic_discount(base_discount: int, now: datetime, recent_event_count: int) -> int:
    result = base_discount * smart_timing_multiplier(now) * demand_multiplier(recent_event_count)
    return max(5, min(40, round(result)))


def recommend_offer(store_name: str, discount: int, competitor_mode: bool = False) -> dict:
    if competitor_mode:
        return {
            "offer_type": "competitor_conquest",
            "discount_percent": discount,
            "message": f"Switch now! {discount}% off at {store_name} for nearby shoppers.",
        }

    return {
        "offer_type": "proximity_offer",
        "discount_percent": discount,
        "message": f"You are nearby {store_name}. Unlock {discount}% instant savings today.",
    }
