from datetime import datetime, timedelta
import math
import os
import random

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pymongo import MongoClient

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FRONTEND_DIR = os.path.join(ROOT_DIR, "frontend")
FRONTEND_STATIC_DIR = os.path.join(FRONTEND_DIR, "static")

DEFAULT_MONGODB_URI = "mongodb+srv://Hackathon123:Hack%40123@cluster0.6otacbb.mongodb.net/?appName=Cluster0&retryWrites=true&w=majority&authSource=admin"
MONGODB_URI = os.getenv("MONGODB_URI", DEFAULT_MONGODB_URI)
MONGODB_DATABASE = os.getenv("MONGODB_DATABASE", "hackathon_db")
STORE_COLLECTION = os.getenv("MONGODB_STORES_COLLECTION", "website_stores")
CUSTOMER_COLLECTION = os.getenv("MONGODB_CUSTOMERS_COLLECTION", "website_customers")
EVENT_COLLECTION = os.getenv("MONGODB_EVENTS_COLLECTION", "website_events")

app = FastAPI(title="GeoFence POS API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files
app.mount("/static", StaticFiles(directory=FRONTEND_STATIC_DIR), name="static")

mongo_client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
mongo_db = mongo_client[MONGODB_DATABASE]


def list_collection(collection_name, sort_key=None, descending=False):
    projection = {"_id": 0}
    cursor = mongo_db[collection_name].find({}, projection)
    if sort_key:
        cursor = cursor.sort(sort_key, -1 if descending else 1)
    return list(cursor)


def next_event_id():
    count = mongo_db[EVENT_COLLECTION].count_documents({}) + 1
    return f"evt_{count:04d}"

# ─── Haversine Distance ───────────────────────────────────────────────────────
def haversine_distance(lat1, lng1, lat2, lng2):
    """Returns distance in meters between two coordinates."""
    R = 6371000  # Earth radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

# ─── AI Offer Engine ──────────────────────────────────────────────────────────
OFFER_TEMPLATES = {
    "Sports & Fitness": [
        {"template": "{discount}% OFF on {product} – Fuel your fitness journey!", "products": ["Running Shoes", "Sports Wear", "Gym Equipment", "Protein Supplements", "Yoga Mats"]},
    ],
    "Electronics": [
        {"template": "{discount}% OFF on {product} – Tech up your life today!", "products": ["Wireless Earbuds", "Smartwatches", "Laptop Accessories", "Phone Cases", "Chargers"]},
    ],
    "Grocery & Food": [
        {"template": "Buy 2 Get 1 FREE on {product} – Fresh deals just for you!", "products": ["Organic Fruits", "Fresh Vegetables", "Dairy Products", "Whole Grain Items", "Healthy Snacks"]},
    ],
    "Fashion & Apparel": [
        {"template": "{discount}% OFF on {product} – Style that fits your budget!", "products": ["Casual Wear", "Formal Shirts", "Dresses", "Accessories", "Footwear"]},
    ],
    "Books & Stationery": [
        {"template": "Flat ₹{flat_off} OFF on {product} – Knowledge at a steal!", "products": ["Bestseller Books", "Stationery Sets", "Art Supplies", "Notebooks", "Study Guides"]},
    ],
}

LOYALTY_DISCOUNTS = {
    "Platinum": (25, 35),
    "Gold": (15, 25),
    "Silver": (10, 20),
    "Bronze": (5, 15),
}

def generate_ai_offer(customer: dict, store: dict) -> dict:
    """Rule-based AI offer generation tailored to customer + store context."""
    store_cat = store["category"]
    customer_history = customer.get("purchase_history", [])
    loyalty = customer.get("loyalty_tier", "Silver")
    preferred_cats = customer.get("preferred_categories", [])

    # Determine relevance score
    is_preferred = store_cat in preferred_cats
    tier_range = LOYALTY_DISCOUNTS.get(loyalty, (10, 20))
    discount = random.randint(*tier_range)
    flat_off = random.choice([50, 100, 150, 200, 250])

    # Pick best product from history context
    templates = OFFER_TEMPLATES.get(store_cat, OFFER_TEMPLATES["Fashion & Apparel"])
    tpl_data = templates[0]
    products = tpl_data["products"]

    # Try to match product to purchase history
    matched_product = None
    for ph in customer_history:
        for prod in products:
            if any(word in ph.lower() for word in prod.lower().split()):
                matched_product = prod
                break
        if matched_product:
            break

    product = matched_product or random.choice(products)
    template = tpl_data["template"]

    offer_text = template.format(
        discount=discount,
        product=product,
        flat_off=flat_off,
        customer_name=customer["name"].split()[0]
    )

    # Validity window
    valid_minutes = random.choice([15, 20, 30, 45, 60])

    # Personalization tag
    if is_preferred:
        personalization = f"🎯 Based on your love for {store_cat}"
    elif customer_history:
        personalization = f"💡 Curated from your purchase history"
    else:
        personalization = f"⭐ Special welcome offer"

    return {
        "offer_text": offer_text,
        "discount": discount,
        "product": product,
        "valid_minutes": valid_minutes,
        "personalization_tag": personalization,
        "loyalty_bonus": loyalty == "Platinum" or loyalty == "Gold",
        "store_name": store["name"],
        "store_category": store_cat,
        "generated_at": datetime.now().isoformat(),
    }

# ─── Models ───────────────────────────────────────────────────────────────────
class LocationUpdate(BaseModel):
    customer_id: str
    lat: float
    lng: float

class TriggerOffer(BaseModel):
    customer_id: str
    store_id: str

# ─── Routes ──────────────────────────────────────────────────────────────────
@app.get("/")
def serve_frontend():
    return FileResponse(os.path.join(FRONTEND_DIR, "index.html"))

@app.get("/api/stores")
def get_stores():
    return list_collection(STORE_COLLECTION)

@app.get("/api/customers")
def get_customers():
    return list_collection(CUSTOMER_COLLECTION)

@app.get("/api/events")
def get_events():
    return list_collection(EVENT_COLLECTION, sort_key="timestamp", descending=True)[:50]

@app.post("/api/check-geofence")
def check_geofence(loc: LocationUpdate):
    """Check if customer is within 100m of any store and generate offers."""
    stores = list_collection(STORE_COLLECTION)
    customers = list_collection(CUSTOMER_COLLECTION)
    events_collection = mongo_db[EVENT_COLLECTION]

    customer = next((c for c in customers if c["id"] == loc.customer_id), None)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    triggered = []
    GEOFENCE_RADIUS = 100  # meters

    for store in stores:
        dist = haversine_distance(loc.lat, loc.lng, store["lat"], store["lng"])
        if dist <= GEOFENCE_RADIUS:
            # Check if already triggered recently (last 5 min) to avoid spam
            recent_threshold = (datetime.now() - timedelta(minutes=5)).isoformat()
            recent = events_collection.find_one(
                {
                    "store_id": store["id"],
                    "customer_id": loc.customer_id,
                    "timestamp": {"$gte": recent_threshold},
                }
            )
            if recent:
                continue

            # Generate AI offer
            offer = generate_ai_offer(customer, store)

            event = {
                "id": next_event_id(),
                "customer_id": loc.customer_id,
                "customer_name": customer["name"],
                "store_id": store["id"],
                "store_name": store["name"],
                "store_category": store["category"],
                "distance_m": round(dist, 1),
                "offer": offer,
                "timestamp": datetime.now().isoformat(),
                "status": "triggered"
            }
            events_collection.insert_one(event)
            triggered.append(event)

    return {"triggered": triggered, "count": len(triggered)}

@app.get("/api/analytics")
def get_analytics():
    events = list_collection(EVENT_COLLECTION)
    stores = list_collection(STORE_COLLECTION)

    total_triggers = len(events)
    store_stats = {}
    for e in events:
        sid = e["store_id"]
        if sid not in store_stats:
            store_stats[sid] = {"count": 0, "name": e["store_name"], "category": e["store_category"]}
        store_stats[sid]["count"] += 1

    # Top store
    top_store = max(store_stats.values(), key=lambda x: x["count"]) if store_stats else None

    # Unique customers reached
    unique_customers = len(set(e["customer_id"] for e in events))

    # Offers by category
    cat_counts = {}
    for e in events:
        cat = e.get("store_category", "Other")
        cat_counts[cat] = cat_counts.get(cat, 0) + 1

    return {
        "total_triggers": total_triggers,
        "unique_customers": unique_customers,
        "active_stores": len(stores),
        "top_store": top_store,
        "store_stats": list(store_stats.values()),
        "category_distribution": cat_counts,
        "recent_events": sorted(events, key=lambda x: x.get("timestamp",""), reverse=True)[:5]
    }

@app.delete("/api/events/clear")
def clear_events():
    mongo_db[EVENT_COLLECTION].delete_many({})
    return {"message": "Events cleared"}


@app.on_event("startup")
def startup():
    mongo_client.admin.command("ping")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
