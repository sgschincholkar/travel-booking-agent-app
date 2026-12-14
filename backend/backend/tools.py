import datetime
import logging
import os
from typing import Optional

import serpapi
from langchain_core.tools import tool
from pydantic.v1 import BaseModel, Field

from backend.weather import MAX_DAYS, city_for, get_weather

logger = logging.getLogger(__name__)


def _redact(text: str) -> str:
    """Remove the search key from anything that may be logged or returned."""
    key = os.environ.get("SERPAPI_API_KEY")
    return text.replace(key, "***") if key else text


def _failed(tool_name: str, query: dict, error: Exception) -> str:
    message = _redact(str(error))
    safe_query = {k: v for k, v in query.items() if k != "api_key"}
    logger.error("%s failed: %s query=%s", tool_name, message, safe_query)
    return f"{tool_name} failed: search service error"


class FlightsInput(BaseModel):
    departure_airport: Optional[str] = Field(description="Departure airport code (IATA)")
    arrival_airport: Optional[str] = Field(description="Arrival airport code (IATA)")
    outbound_date: Optional[str] = Field(description="Outbound date (YYYY-MM-DD)")
    return_date: Optional[str] = Field(description="Return date (YYYY-MM-DD)")
    adults: Optional[int] = Field(1, description="Number of adults (default 1)")
    children: Optional[int] = Field(0, description="Number of children (default 0)")
    infants_in_seat: Optional[int] = Field(0, description="Number of infants in seat (default 0)")
    infants_on_lap: Optional[int] = Field(0, description="Number of infants on lap (default 0)")


class FlightsInputSchema(BaseModel):
    params: FlightsInput


@tool(args_schema=FlightsInputSchema)
def flights_finder(params: FlightsInput):
    """
    Find flights using the Google Flights engine (via SerpAPI).
    Returns:
        dict or str: Flight search results or error message.
    """
    query = {
        "api_key": os.environ.get("SERPAPI_API_KEY"),
        "engine": "google_flights",
        "hl": "en",
        "gl": "in",
        "departure_id": params.departure_airport,
        "arrival_id": params.arrival_airport,
        "outbound_date": params.outbound_date,
        "return_date": params.return_date,
        "currency": "INR",
        "adults": params.adults,
        "infants_in_seat": params.infants_in_seat,
        "stops": "2",
        "infants_on_lap": params.infants_on_lap,
        "children": params.children,
        "type": "1" if params.return_date else "2",
    }
    try:
        data = serpapi.search(query).data
        return (data.get("best_flights") or data.get("other_flights") or [])[:10]
    except Exception as e:
        return _failed("flights_finder", query, e)


class HotelsInput(BaseModel):
    q: str = Field(description='Location for hotels (e.g., "New York")')
    check_in_date: str = Field(description="Check-in date (YYYY-MM-DD)")
    check_out_date: str = Field(description="Check-out date (YYYY-MM-DD)")
    sort_by: Optional[str] = Field(8, description="Sorting parameter (default=8 for rating)")
    adults: Optional[int] = Field(1, description="Number of adults (default 1)")
    children: Optional[int] = Field(0, description="Number of children (default 0)")
    rooms: Optional[int] = Field(1, description="Number of rooms (default 1)")
    hotel_class: Optional[str] = Field(None, description='Filter by hotel class (e.g., "3" or "4")')


class HotelsInputSchema(BaseModel):
    params: HotelsInput


@tool(args_schema=HotelsInputSchema)
def hotels_finder(params: HotelsInput):
    """
    Find hotels using the Google Hotels engine (via SerpAPI).
    Returns:
        list or str: Up to 5 hotel property dicts or error message.
    """
    query = {
        "api_key": os.environ.get("SERPAPI_API_KEY"),
        "engine": "google_hotels",
        "hl": "en",
        "gl": "in",
        "q": params.q,
        "check_in_date": params.check_in_date,
        "check_out_date": params.check_out_date,
        "currency": "INR",
        "adults": params.adults,
        "children": params.children,
        "rooms": params.rooms,
        "sort_by": params.sort_by,
        "hotel_class": params.hotel_class,
    }
    try:
        data = serpapi.search(query).data
        return data.get("properties", [])[:5]
    except Exception as e:
        return _failed("hotels_finder", query, e)


class WeatherInput(BaseModel):
    location: str = Field(description='City or airport code (e.g., "Mumbai" or "BOM")')
    start_date: str = Field(description="First day of the stay (YYYY-MM-DD)")
    end_date: str = Field(description="Last day of the stay (YYYY-MM-DD)")


class WeatherInputSchema(BaseModel):
    params: WeatherInput


@tool(args_schema=WeatherInputSchema)
def weather_finder(params: WeatherInput):
    """
    Get the weather for a destination over the travel dates (via Visual Crossing).
    Returns:
        dict or str: Daily high, low and conditions in Celsius, or error message.
        "typical": true means usual weather for those dates, not a forecast.
    """
    try:
        first = datetime.date.fromisoformat(params.start_date)
        last = datetime.date.fromisoformat(params.end_date)
        limit = first + datetime.timedelta(days=MAX_DAYS - 1)
        result = get_weather(city_for(params.location), params.start_date, min(last, limit).isoformat())
    except ValueError:
        return "weather_finder failed: dates must be YYYY-MM-DD, with the end on or after the start"

    if not result["ok"]:
        return "weather_finder failed: weather service unavailable"
    days = [{k: v for k, v in day.items() if k != "hours"} for day in result["days"]]
    answer = {"location": result["location"], "days": days}
    if last > limit:
        answer["note"] = f"Only the first {MAX_DAYS} days of the stay are included."
    return answer


TOOLS = [flights_finder, hotels_finder, weather_finder]
