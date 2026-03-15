from math import atan2, cos, radians, sin, sqrt


EARTH_RADIUS_M = 6371000


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    phi1 = radians(lat1)
    phi2 = radians(lat2)
    d_phi = radians(lat2 - lat1)
    d_lambda = radians(lon2 - lon1)

    a = sin(d_phi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(d_lambda / 2) ** 2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return EARTH_RADIUS_M * c


def inside_geofence(
    customer_lat: float,
    customer_lng: float,
    store_lat: float,
    store_lng: float,
    radius_m: int,
) -> bool:
    return haversine_m(customer_lat, customer_lng, store_lat, store_lng) <= radius_m
