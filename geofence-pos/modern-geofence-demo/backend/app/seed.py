from app.config import settings


DEFAULT_STORES = [
    {
        "name": "NEXUS Fashion Plaza",
        "category": "Fashion",
        "lat": 17.4382,
        "lng": 78.4983,
        "geofence_radius_m": 110,
        "is_competitor": False,
    },
    {
        "name": "Urban Electronics Hub",
        "category": "Electronics",
        "lat": 17.4444,
        "lng": 78.5029,
        "geofence_radius_m": 100,
        "is_competitor": False,
    },
    {
        "name": "FreshLane Market",
        "category": "Grocery",
        "lat": 17.4415,
        "lng": 78.4931,
        "geofence_radius_m": 90,
        "is_competitor": False,
    },
    {
        "name": "Competitor Alpha Mart",
        "category": "Grocery",
        "lat": 17.4322,
        "lng": 78.5055,
        "geofence_radius_m": settings.competitor_geofence_radius_m,
        "is_competitor": True,
    },
    {
        "name": "Competitor Tech Mall",
        "category": "Electronics",
        "lat": 17.4472,
        "lng": 78.4895,
        "geofence_radius_m": settings.competitor_geofence_radius_m,
        "is_competitor": True,
    },
]
