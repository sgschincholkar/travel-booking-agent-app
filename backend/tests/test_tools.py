import pytest

from backend import tools


class Result:
    def __init__(self, data):
        self.data = data


@pytest.fixture
def fake(monkeypatch):
    state = {"data": {"best_flights": [], "properties": []}, "error": None, "queries": []}

    def search(query):
        state["queries"].append(query)
        if state["error"]:
            raise state["error"]
        return Result(state["data"])

    monkeypatch.setattr(tools.serpapi, "search", search)
    monkeypatch.setenv("SERPAPI_API_KEY", "SECRET123")
    return state


def flights(**extra):
    params = {"departure_airport": "DEL", "arrival_airport": "BLR", "outbound_date": "2027-01-15"}
    return tools.flights_finder.invoke({"params": {**params, **extra}})


def hotels():
    return tools.hotels_finder.invoke(
        {"params": {"q": "Bangalore", "check_in_date": "2027-01-15", "check_out_date": "2027-01-17"}}
    )


def test_flights_use_india_and_rupees(fake):
    flights()
    q = fake["queries"][0]
    assert (q["gl"], q["currency"]) == ("in", "INR")


def test_hotels_use_india_and_rupees(fake):
    hotels()
    q = fake["queries"][0]
    assert (q["gl"], q["currency"]) == ("in", "INR")


def test_one_way_sets_type_2(fake):
    flights()
    assert fake["queries"][0]["type"] == "2"


def test_round_trip_sets_type_1(fake):
    flights(return_date="2027-01-17")
    assert fake["queries"][0]["type"] == "1"


def test_falls_back_to_other_flights(fake):
    fake["data"] = {"other_flights": [{"price": 5}]}
    assert flights() == [{"price": 5}]


def test_no_flights_at_all_returns_empty(fake):
    fake["data"] = {}
    assert flights() == []


@pytest.mark.parametrize("call", [flights, hotels])
def test_error_hides_key(fake, caplog, call):
    fake["error"] = RuntimeError("bad url https://x?api_key=SECRET123")
    result = call()
    assert "SECRET123" not in result
    assert "SECRET123" not in caplog.text
    assert result.endswith("failed: search service error")
    assert "bad url" in caplog.text


def test_long_flight_lists_are_cut(fake):
    fake["data"] = {"other_flights": [{"price": i} for i in range(40)]}
    assert len(flights()) == 10


def test_flights_with_one_stop_are_included(fake):
    flights()
    assert fake["queries"][0]["stops"] == "2"
