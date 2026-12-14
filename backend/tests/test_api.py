from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


def test_weather_uses_city_name(monkeypatch):
    monkeypatch.setattr(main, "get_weather", lambda loc, start, end: {"location": loc})
    r = client.get("/api/weather", params={"location": "DEL", "start": "2027-01-15", "end": "2027-01-17"})
    assert (r.status_code, r.json()) == (200, {"location": "Delhi"})


def test_weather_rejects_bad_dates():
    r = client.get("/api/weather", params={"location": "DEL", "start": "soon", "end": "later"})
    assert r.status_code == 400
