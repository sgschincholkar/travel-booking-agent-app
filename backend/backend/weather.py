"""Weather for trip cities from Visual Crossing, kept for one hour per answer."""
import datetime
import json
import logging
import os
import re
import time
import urllib.parse
import urllib.request

logger = logging.getLogger(__name__)

BASE_URL = "https://weather.visualcrossing.com/VisualCrossingWebServices/rest/services/timeline"
CACHE_SECONDS = 3600
CACHE_LIMIT = 200
MAX_DAYS = 7
CALLS_PER_HOUR = 60
RANGE_FIELDS = "days,stats,statsfcst,fcst"
HOUR_FIELDS = "days,hours,stats,statsfcst,fcst"
_cache: dict = {}
_calls: list = []

CITIES = {
    "DEL": "Delhi", "BOM": "Mumbai", "BLR": "Bangalore", "MAA": "Chennai", "CCU": "Kolkata",
    "HYD": "Hyderabad", "PNQ": "Pune", "AMD": "Ahmedabad", "GOI": "Goa", "GOX": "Goa",
    "COK": "Kochi", "JAI": "Jaipur", "LKO": "Lucknow", "IXC": "Chandigarh", "GAU": "Guwahati",
    "TRV": "Thiruvananthapuram", "SXR": "Srinagar", "VNS": "Varanasi", "ATQ": "Amritsar", "IDR": "Indore",
    "DXB": "Dubai", "SIN": "Singapore", "BKK": "Bangkok", "LHR": "London", "CDG": "Paris",
    "JFK": "New York", "EWR": "New York", "SFO": "San Francisco", "LAX": "Los Angeles", "HND": "Tokyo",
    "NRT": "Tokyo", "HKG": "Hong Kong", "KUL": "Kuala Lumpur", "DOH": "Doha", "AUH": "Abu Dhabi",
    "CMB": "Colombo", "KTM": "Kathmandu", "MLE": "Male", "SYD": "Sydney", "FRA": "Frankfurt",
    "AMS": "Amsterdam", "MAD": "Madrid", "FCO": "Rome", "IST": "Istanbul", "ORD": "Chicago",
}


def city_for(code_or_place: str) -> str:
    """Turn an airport code or a hotel search phrase into a place name."""
    value = code_or_place.strip()
    if re.fullmatch(r"[A-Z]{3}", value):
        return CITIES.get(value, f"{value} airport")
    return re.split(r"\bhotels?\s+(?:in|near)\s+", value, flags=re.IGNORECASE)[-1]


def _fetch(url: str) -> dict:
    with urllib.request.urlopen(url, timeout=15) as response:
        return json.load(response)


def get_weather(location: str, start: str, end: str, at: str | None = None) -> dict:
    """Days from start to end, with hourly readings for the single day `at`."""
    first, last = datetime.date.fromisoformat(start), datetime.date.fromisoformat(end)
    if not 0 <= (last - first).days < MAX_DAYS:
        raise ValueError("end date must be on or after start date, within one week")
    if at and not first <= datetime.date.fromisoformat(at) <= last:
        raise ValueError("hourly date must be inside the range")

    try:
        days = _lookup(location, start, end, RANGE_FIELDS)
        if at:
            hourly = {d["date"]: d["hours"] for d in _lookup(location, at, at, HOUR_FIELDS)}
            days = [{**d, "hours": hourly.get(d["date"], [])} for d in days]
    except Exception as e:
        key = os.environ.get("VISUAL_CROSSING_API_KEY", "")
        message = str(e).replace(key, "***") if key else str(e)
        logger.error("weather failed for %r: %s", location, message)
        return {"ok": False, "location": location}
    return {"ok": True, "location": location, "days": days}


def _lookup(location: str, start: str, end: str, include: str) -> list:
    now = time.time()
    cache_key = (location, start, end, include)
    cached = _cache.get(cache_key)
    if cached and now - cached[0] < CACHE_SECONDS:
        return cached[1]

    _calls[:] = [t for t in _calls if now - t < CACHE_SECONDS]
    if len(_calls) >= CALLS_PER_HOUR:
        raise RuntimeError("hourly weather lookup limit reached")
    _calls.append(now)

    query = urllib.parse.urlencode({
        "unitGroup": "metric", "include": include, "contentType": "json",
        "key": os.environ.get("VISUAL_CROSSING_API_KEY", ""),
    })
    url = f"{BASE_URL}/{urllib.parse.quote(location, safe='')}/{start}/{end}?{query}"
    days = [_day(d) for d in _fetch(url)["days"]]

    if len(_cache) >= CACHE_LIMIT:
        _cache.clear()
    _cache[cache_key] = (now, days)
    return days


def _day(day: dict) -> dict:
    return {
        "date": day.get("datetime"),
        "tempmax": day.get("tempmax"),
        "tempmin": day.get("tempmin"),
        "conditions": day.get("conditions"),
        "typical": day.get("source") in ("stats", "statsfcst"),
        "hours": [
            {"time": h.get("datetime", "")[:5], "temp": h.get("temp"), "conditions": h.get("conditions")}
            for h in day.get("hours") or []
        ],
    }
