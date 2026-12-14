import json

from langchain_core.messages import AIMessage, ToolMessage

from backend.searches import extract_searches

FLIGHT_ARGS = {"departure_airport": "DEL", "arrival_airport": "BLR", "outbound_date": "2027-01-15", "adults": 2, "children": 1}
HOTEL_ARGS = {"q": "Bangalore", "check_in_date": "2027-01-15", "check_out_date": "2027-01-17"}


def leg(src, dst, dep, arr):
    return {"departure_airport": {"id": src, "time": dep}, "arrival_airport": {"id": dst, "time": arr},
            "airline": "IndiGo", "flight_number": "6E 826"}


FLIGHT = {"price": 11200, "total_duration": 300, "flights": [
    leg("DEL", "BOM", "2027-01-15 09:30", "2027-01-15 11:30"),
    leg("BOM", "BLR", "2027-01-15 12:30", "2027-01-15 14:30")]}
HOTEL = {"name": "Bloom", "overall_rating": 4.8, "reviews": 3208, "link": "https://bloom.example",
         "rate_per_night": {"extracted_lowest": 3100}, "total_rate": {"extracted_lowest": 6200}}


def pair(name, args, result, call_id):
    content = result if isinstance(result, str) else json.dumps(result)
    return [AIMessage(content="", tool_calls=[{"name": name, "args": {"params": args}, "id": call_id}]),
            ToolMessage(content=content, tool_call_id=call_id, name=name)]


def flights(result, args=FLIGHT_ARGS, call_id="f"):
    return pair("flights_finder", args, result, call_id)


def hotels(result, args=HOTEL_ARGS, call_id="h"):
    return pair("hotels_finder", args, result, call_id)


def test_maps_flight():
    [search] = extract_searches(flights([FLIGHT]))
    assert (search["type"], search["ok"], search["from"], search["to"]) == ("flights", True, "DEL", "BLR")
    assert (search["travellers"], search["return_date"]) == (3, None)
    assert search["flights"] == [{"airline": "IndiGo", "flight_number": "6E 826", "depart_time": "2027-01-15 09:30",
                                  "arrive_time": "2027-01-15 14:30", "duration_min": 300, "stops": 1, "price": 11200}]


def test_maps_hotel():
    [search] = extract_searches(hotels([HOTEL]))
    assert (search["type"], search["location"], search["check_in"], search["check_out"]) == (
        "hotels", "Bangalore", "2027-01-15", "2027-01-17")
    assert search["hotels"] == [{"name": "Bloom", "rating": 4.8, "reviews": 3208, "price_per_night": 3100,
                                 "total_price": 6200, "website": "https://bloom.example"}]


def test_hotel_star_filter_is_passed_on():
    [search] = extract_searches(hotels([HOTEL], {**HOTEL_ARGS, "hotel_class": "3"}))
    assert search["hotel_class"] == "3"


def test_hotel_without_price_or_rating():
    [search] = extract_searches(hotels([{"name": "Panchami"}]))
    assert search["hotels"] == [{"name": "Panchami", "rating": None, "reviews": None, "price_per_night": None,
                                 "total_price": None, "website": None}]


def test_error_text_marks_failed():
    [search] = extract_searches(flights("400 Client Error: secret detail"))
    assert (search["ok"], search["flights"]) == (False, [])
    assert "secret detail" not in json.dumps(search)


def test_identical_search_listed_once():
    messages = flights([FLIGHT], call_id="a") + flights([FLIGHT], call_id="b")
    assert len(extract_searches(messages)) == 1


def test_failed_then_successful_retry_hides_failure():
    retry = {**FLIGHT_ARGS, "outbound_date": "2027-01-16"}
    messages = flights("boom", call_id="a") + flights([FLIGHT], retry, "b")
    [search] = extract_searches(messages)
    assert search["ok"] and search["outbound_date"] == "2027-01-16"


def test_two_dates_give_two_sections():
    later = {**FLIGHT_ARGS, "outbound_date": "2027-01-20"}
    assert len(extract_searches(flights([FLIGHT], call_id="a") + flights([FLIGHT], later, "b"))) == 2


def test_no_tool_calls_gives_empty_list():
    assert extract_searches([AIMessage(content="Which date?")]) == []
