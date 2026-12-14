import pytest

from backend import weather

PAYLOAD = {"resolvedAddress": "Delhi, India", "days": [
    {"datetime": "2027-01-15", "tempmax": 20.4, "tempmin": 8.2, "conditions": "Clear", "source": "stats",
     "hours": [{"datetime": "09:00:00", "temp": 12.3, "conditions": "Clear"}]},
    {"datetime": "2027-01-16", "tempmax": 21, "tempmin": 9, "conditions": "Rain", "source": "fcst", "hours": []},
]}


@pytest.fixture
def fake(monkeypatch):
    state = {"urls": [], "error": None, "now": 1000.0}

    def fetch(url):
        state["urls"].append(url)
        if state["error"]:
            raise state["error"]
        return PAYLOAD

    weather._cache.clear()
    weather._calls.clear()
    monkeypatch.setattr(weather, "_fetch", fetch)
    monkeypatch.setattr(weather.time, "time", lambda: state["now"])
    monkeypatch.setenv("VISUAL_CROSSING_API_KEY", "SECRET456")
    return state


def get():
    return weather.get_weather("Delhi", "2027-01-15", "2027-01-16")


def test_known_airport_code_maps_to_city():
    assert weather.city_for("DEL") == "Delhi"
    assert weather.city_for("BLR") == "Bangalore"


def test_unknown_value_passes_through():
    assert weather.city_for("XQZ") == "XQZ airport"
    assert weather.city_for("Jaipur") == "Jaipur"


def test_range_is_asked_without_hours(fake):
    get()
    [url] = fake["urls"]
    assert "/Delhi/2027-01-15/2027-01-16?" in url
    assert "unitGroup=metric" in url and "include=days%2Cstats%2Cstatsfcst%2Cfcst" in url


def test_hours_are_asked_for_one_day_only(fake):
    weather.get_weather("Delhi", "2027-01-15", "2027-01-16", "2027-01-15")
    assert len(fake["urls"]) == 2
    assert "/Delhi/2027-01-15/2027-01-15?" in fake["urls"][1] and "hours" in fake["urls"][1]


def test_lookups_stop_at_the_hourly_limit(fake):
    for i in range(weather.CALLS_PER_HOUR):
        weather.get_weather(f"Town{i}", "2027-01-15", "2027-01-16")
    assert weather.get_weather("Onemore", "2027-01-15", "2027-01-16")["ok"] is False
    assert len(fake["urls"]) == weather.CALLS_PER_HOUR


def test_shapes_days_and_hours(fake):
    result = weather.get_weather("Delhi", "2027-01-15", "2027-01-16", "2027-01-15")
    assert (result["ok"], result["location"]) == (True, "Delhi")
    assert result["days"][0]["hours"] == [{"time": "09:00", "temp": 12.3, "conditions": "Clear"}]
    assert (result["days"][0]["tempmax"], result["days"][0]["tempmin"]) == (20.4, 8.2)


def test_statistical_days_marked_typical(fake):
    assert [d["typical"] for d in get()["days"]] == [True, False]


def test_answer_reused_within_an_hour(fake):
    get()
    fake["now"] += 3599
    get()
    assert len(fake["urls"]) == 1


def test_asked_again_after_an_hour(fake):
    get()
    fake["now"] += 3601
    get()
    assert len(fake["urls"]) == 2


def test_failure_returns_not_ok_without_key(fake, caplog):
    fake["error"] = RuntimeError("401 for url key=SECRET456")
    assert get() == {"ok": False, "location": "Delhi"}
    assert "SECRET456" not in caplog.text


@pytest.mark.parametrize("start,end", [("tomorrow", "2027-01-16"), ("2027-01-16", "2027-01-15"), ("2027-01-01", "2027-01-08")])
def test_bad_date_rejected(fake, start, end):
    with pytest.raises(ValueError):
        weather.get_weather("Delhi", start, end)
    assert fake["urls"] == []


def test_location_cannot_change_the_url_path(fake):
    weather.get_weather("a/../b?x=1", "2027-01-15", "2027-01-16")
    assert "/a%2F..%2Fb%3Fx%3D1/2027-01-15/" in fake["urls"][0]


def test_hotel_search_text_reduced_to_place():
    assert weather.city_for("3 star hotels in Bangalore") == "Bangalore"


def test_statistical_forecast_marked_typical():
    assert weather._day({"source": "statsfcst"})["typical"] is True
