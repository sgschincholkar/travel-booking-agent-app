"""Turn an agent conversation into structured flight and hotel results for the screen."""
import json

from langchain_core.messages import AIMessage, AnyMessage, ToolMessage


def extract_searches(messages: list[AnyMessage]) -> list[dict]:
    calls = {
        call["id"]: call
        for message in messages
        if isinstance(message, AIMessage)
        for call in message.tool_calls
    }
    found = {}
    for message in messages:
        if not isinstance(message, ToolMessage) or message.tool_call_id not in calls:
            continue
        call = calls[message.tool_call_id]
        build = {"flights_finder": _flight_search, "hotels_finder": _hotel_search}.get(call["name"])
        if not build:
            continue
        params = call["args"].get("params", {})
        found[(call["name"], json.dumps(params, sort_keys=True))] = build(params, _rows(message.content))

    searches = list(found.values())
    succeeded = {_subject(s) for s in searches if s["ok"]}
    return [s for s in searches if s["ok"] or _subject(s) not in succeeded]


def _subject(search: dict) -> tuple:
    return (search["type"], search.get("from"), search.get("to"), search.get("location"))


def _rows(content):
    """The tool's list of results, or None when the tool returned an error."""
    try:
        rows = json.loads(content)
    except (TypeError, ValueError):
        return None
    return rows if isinstance(rows, list) else None


def _flight_search(params: dict, rows) -> dict:
    return {
        "type": "flights",
        "ok": rows is not None,
        "from": params.get("departure_airport"),
        "to": params.get("arrival_airport"),
        "outbound_date": params.get("outbound_date"),
        "return_date": params.get("return_date"),
        "travellers": sum(
            params.get(k) or 0 for k in ("children", "infants_in_seat", "infants_on_lap")
        ) + (params.get("adults") or 1),
        "flights": [_flight(row) for row in rows or [] if row.get("flights")],
    }


def _flight(row: dict) -> dict:
    legs = row["flights"]
    return {
        "airline": legs[0].get("airline"),
        "flight_number": legs[0].get("flight_number"),
        "depart_time": (legs[0].get("departure_airport") or {}).get("time"),
        "arrive_time": (legs[-1].get("arrival_airport") or {}).get("time"),
        "duration_min": row.get("total_duration"),
        "stops": len(legs) - 1,
        "price": row.get("price"),
    }


def _hotel_search(params: dict, rows) -> dict:
    return {
        "type": "hotels",
        "ok": rows is not None,
        "location": params.get("q"),
        "check_in": params.get("check_in_date"),
        "check_out": params.get("check_out_date"),
        "hotel_class": params.get("hotel_class"),
        "hotels": [
            {
                "name": row.get("name"),
                "rating": row.get("overall_rating"),
                "reviews": row.get("reviews"),
                "price_per_night": (row.get("rate_per_night") or {}).get("extracted_lowest"),
                "total_price": (row.get("total_rate") or {}).get("extracted_lowest"),
                "website": row.get("link"),
            }
            for row in rows or []
        ],
    }
