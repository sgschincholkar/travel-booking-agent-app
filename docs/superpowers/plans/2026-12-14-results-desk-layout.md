# Results Desk Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show flights and hotels as real tables, in rupees, with replies no longer cut off.

**Architecture:** The search tools already return structured results. The agent stores them as JSON, a new pure function turns the conversation into a `searches` list, and `/api/query` returns it next to the text. The screen draws tables from `searches` and formats the text below.

**Tech Stack:** Python 3.11, FastAPI, LangGraph (pinned in `backend/requirements.txt`), pytest; Next.js 14, React 18, `react-markdown`, `remark-gfm`; Node 22 test runner.

**Spec:** `docs/superpowers/specs/2026-12-14-results-desk-layout-design.md`

## Global Constraints

- Searches use `gl=in`, `currency=INR`, `hl=en`. All prices shown in rupees.
- Keep every item in the "do-not-revert" list in `CLAUDE.md`. No version changes to pinned Python packages.
- `/api/query` keeps `thread_id` and `response`; `searches` is added.
- The search key never appears in logs, tool results, API responses or test output.
- Hotel labels, exact copy: `Price found for your dates`, `No price for your dates`.
- Failure copy, exact: `Flight search failed`, `Hotel search failed`.
- Not in this step: booking links, picking or booking, chat, streaming.
- Work on branch `results-desk`. Local commits only. No push without the user's approval (a push to `main` redeploys the live app).
- `backend/main.py` already has an uncommitted blank-line change, and `CLAUDE.md` is untracked. Leave `CLAUDE.md` out of commits.
- Do not commit `.env`, `node_modules`, `.next`, `next-env.d.ts` or `package-lock.json`.

## Review Focus

1. A one-way request ("flight to Goa on Friday"): flights are returned, not an error. (Task 1)
2. A search error whose text contains the key: redacted everywhere. (Task 1)
3. The service returns no `best_flights`: show `other_flights`, or "No flights found". (Task 1)
4. A hotel with no price, rating or website: row still renders. (Tasks 3, 4)
5. A new search, or a failed one, while old results are on screen: old tables and email bar clear, so old results cannot be emailed by mistake. (Task 5)

---

### Task 1: Search tools — rupees, one-way, no leaked key

**Files:**
- Modify: `backend/backend/tools.py`
- Test: `backend/tests/test_tools.py`, `backend/tests/conftest.py`

**Interfaces:**
- Produces: `flights_finder` returns `list[dict]` or an error `str`; `hotels_finder` the same. Error strings never contain the key.

- [ ] **Step 1: Set up.** `git checkout -b results-desk`; `cd backend && python3.11 -m venv .venv && .venv/bin/pip install -r requirements.txt pytest`. `conftest.py` puts `backend/` on `sys.path`.

- [ ] **Step 2: Write the failing tests.** A fixture replaces `backend.tools.serpapi.search` with a fake that records the query and returns `.data` or raises; it sets `SERPAPI_API_KEY=SECRET123`.

```python
def test_flights_use_india_and_rupees(fake):      # q["gl"] == "in" and q["currency"] == "INR"
def test_hotels_use_india_and_rupees(fake):       # same two asserts
def test_one_way_sets_type_2(fake):               # no return_date: q["type"] == "2"
def test_round_trip_sets_type_1(fake):            # with return_date: q["type"] == "1"
def test_falls_back_to_other_flights(fake):       # data {"other_flights": [F]} -> [F]
def test_no_flights_at_all_returns_empty(fake):   # data {} -> []
def test_error_hides_key(fake, caplog):           # fake raises Exception("bad url api_key=SECRET123")
                                                  # "SECRET123" not in result, nor in caplog.text
```

- [ ] **Step 3:** Run `.venv/bin/python -m pytest tests/test_tools.py -v`. Expected: FAIL.

- [ ] **Step 4: Implement.** `best_flights` falling back to `other_flights`, then `[]`. Add `type`. Add `_redact(text: str) -> str` that replaces the key with `***`; use it for the returned string and the log line. Replace `logger.exception` with `logger.error`, and log the query without `api_key`.

- [ ] **Step 5:** Run the tests. Expected: PASS. Commit `fix: rupee searches, one-way flights, keep search key out of logs`.

### Task 2: Agent — JSON tool results, longer replies, rupee prompt

**Files:**
- Modify: `backend/backend/agent.py`
- Test: `backend/tests/test_agent.py`

**Interfaces:**
- Produces: `ToolMessage.content` is `json.dumps(result)` for lists and dicts, and the plain string for errors.

- [ ] **Step 1: Write the failing tests** (set a dummy `ANTHROPIC_API_KEY`; no network calls).

```python
def test_tool_result_is_json():        # invoke_tools with a stubbed tool: json.loads(content) == stub result
def test_error_string_stays_plain():   # content == "boom"
def test_reply_limit():                # Agent()._tools_llm.bound.max_tokens == 4096
def test_prompt_asks_for_rupees():     # "₹" in build_tools_system_prompt() and "$" not in it
```

- [ ] **Step 2:** Run `.venv/bin/python -m pytest tests/test_agent.py -v`. Expected: FAIL.

- [ ] **Step 3: Implement.** `ChatAnthropic(model="claude-sonnet-5", max_tokens=4096)`; `json.dumps(..., ensure_ascii=False)` in `invoke_tools`; change the price example in the prompt to `Rate: ₹5,800 per night` / `Total: ₹11,600`.

- [ ] **Step 4:** Run all backend tests. Expected: PASS. Commit `fix: stop cut-off replies and store tool results as JSON`.

### Task 3: Build `searches` and return it from the API

**Files:**
- Create: `backend/backend/searches.py`
- Modify: `backend/main.py` (`QueryResponse`, `query`)
- Test: `backend/tests/test_searches.py`

**Interfaces:**
- Consumes: JSON tool results from Task 2. Tool call args are `{"params": {...}}`.
- Produces: `extract_searches(messages: list[AnyMessage]) -> list[dict]`, and `QueryResponse.searches: list[dict]`.

```
flights: {type:"flights", ok, from, to, outbound_date, return_date|null, travellers,
          flights:[{airline, flight_number, depart_time, arrive_time, duration_min, stops, price|null}]}
hotels:  {type:"hotels", ok, location, check_in, check_out,
          hotels:[{name, rating|null, reviews|null, price_per_night|null, total_price|null, website|null}]}
```

Mapping: airline, flight number and departure time from the first leg; arrival time from the last leg; `duration_min` = `total_duration`; `stops` = number of legs minus 1; `travellers` = adults + children + infants. Hotel prices = `rate_per_night.extracted_lowest` and `total_rate.extracted_lowest`; `reviews`, `overall_rating` → `rating`, `link` → `website`.

- [ ] **Step 1: Write the failing tests**, building `AIMessage(tool_calls=...)` and `ToolMessage` pairs by hand.

```python
def test_maps_flight():                 # two legs: stops == 1, arrive_time is the last leg's
def test_maps_hotel():
def test_hotel_without_price_or_rating():   # fields are None, hotel still listed
def test_error_text_marks_failed():     # ok is False, list is empty, error text nowhere in output
def test_identical_search_listed_once():
def test_failed_then_successful_retry_hides_failure():   # same type and route/location
def test_two_dates_give_two_sections():
def test_no_tool_calls_gives_empty_list():
```

- [ ] **Step 2:** Run `.venv/bin/python -m pytest tests/test_searches.py -v`. Expected: FAIL.

- [ ] **Step 3: Implement** `extract_searches`, then in `main.py` add `searches: list[dict] = []` and pass `extract_searches(state["messages"])`.

- [ ] **Step 4:** Run all backend tests, then `.venv/bin/python -c "import main"` with dummy keys. Expected: PASS, no import error. Commit `feat: return flight and hotel data from /api/query`.

### Task 3b: Weather

**Files:** Create `backend/backend/weather.py`; modify `backend/main.py`; test `backend/tests/test_weather.py`.

**Interfaces:**
- Produces: `city_for(code_or_place: str) -> str`; `get_weather(location: str, start: str, end: str) -> dict` returning
  `{ok, location, days: [{date, tempmax, tempmin, conditions, typical, hours: [{time: "HH:00", temp, conditions}]}]}`,
  or `{ok: False, location}`; `GET /api/weather?location=&start=&end=`.

- [ ] Tests first: `test_known_airport_code_maps_to_city`, `test_unknown_value_passes_through`, `test_asks_for_metric_days_and_hours`,
  `test_statistical_days_marked_typical`, `test_answer_reused_within_an_hour`, `test_asked_again_after_an_hour`,
  `test_failure_returns_not_ok_without_key`, `test_bad_date_rejected`.
- [ ] Implement, run all backend tests, commit `feat: hourly weather for trip cities`.

### Task 4: Screen data types and formatting

**Files:**
- Create: `frontend/app/types.ts`, `frontend/lib/format.ts`, `frontend/lib/format.test.ts`

**Interfaces:**
- Produces: types `FlightSearch`, `HotelSearch`, `Search` (field names exactly as Task 3); `inr(n: number | null): string`; `clock(t: string): string`; `duration(min: number): string`; `cheapestIndex(prices: (number | null)[]): number` (-1 if none); `hotelLabel(price: number | null): string`.

- [ ] **Step 1: Write the failing tests** (import with `./format.ts`).

```ts
inr(12500) === '₹12,500'         inr(125000) === '₹1,25,000'      inr(null) === '—'
clock('2027-01-15 09:30') === '09:30'                             duration(175) === '2h 55m'
cheapestIndex([null, 220, 211]) === 2                             cheapestIndex([null]) === -1
hotelLabel(3000) === 'Price found for your dates'
hotelLabel(null) === 'No price for your dates'
```

- [ ] **Step 2:** `cd frontend && npm install && node --experimental-strip-types --test lib/format.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** with `Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0})`.
- [ ] **Step 4:** Run the tests. Expected: PASS. Commit `feat: screen data types and rupee formatting`.

### Task 5: The Results desk screen

**Files:**
- Create: `frontend/app/components/FlightTable.tsx`, `HotelList.tsx`, `Reply.tsx`, `EmailBar.tsx`
- Modify: `frontend/app/page.tsx`, `frontend/app/globals.css`, `frontend/package.json` (add `react-markdown`, `remark-gfm`)

**Interfaces:**
- Consumes: Task 4 types and helpers.
- Produces: `FlightTable({search}: {search: FlightSearch})`, `HotelList({search}: {search: HotelSearch})`, `Reply({text, folded}: {text: string; folded: boolean})`, `EmailBar({apiUrl, threadId}: {apiUrl: string; threadId: string})`.

- [ ] **Step 1: Layout.** Design 1 "Weather first": one centred column (max 880px): search pill, `WeatherCard`s, Flights / Hotels tabs, `Reply`, `EmailBar` behind an `Email this plan` button. Cards refetch every hour. No purple header.
- [ ] **Step 2: Flight table.** Columns: Airline (with flight number), Departs, Arrives, Duration, Stops (`Non-stop` or count), Price. Mark the cheapest. Heading shows route, dates, travellers. For round trips add the line `Times shown are for the outbound flight.` Empty: `No flights found`.
- [ ] **Step 3: Hotel list.** Name, rating and review count, per night, total, `hotelLabel`. No website link yet. Empty: `No hotels found`.
- [ ] **Step 4: Reply.** `react-markdown` with `remark-gfm`; images removed; links open in a new tab with `rel="noopener noreferrer"`; no raw HTML. Folded under `Full reply (this is what gets emailed)` when any search exists, open otherwise. Replies from a server without `searches` must still render (`searches ?? []`).
- [ ] **Step 5: Email bar** with From, To, Subject and `Email this plan`; same request as today. On every new search clear `threadId`, `response`, `searches`, errors and email status (give `EmailBar` `key={threadId}`).
- [ ] **Step 6:** `npm run build`. Expected: no type errors.
- [ ] **Step 7: Check in the browser** against a throwaway mock server in the scratchpad that serves sample `/api/query` answers: full results, no searches, failed search, hotel without price, server error after a success. Screenshot wide and phone width. Expected: matches the spec sketch; nothing stale after the error.
- [ ] **Step 8:** Commit `feat: results desk layout`.

### Task 6: Real data check, then ship

**Needs from you:** the SerpAPI key in `backend/.env` (empty today) and an `ANTHROPIC_API_KEY` there for a local run.

- [ ] **Step 1:** Run one real flight search and one hotel search plus two hotel detail calls (about 4 paid searches, key hidden). Confirm the field names used in Task 3, whether the round-trip price is the total, and which booking sites appear. Fix mappings and tests if they differ.
- [ ] **Step 2:** Run the app locally with one real query. Expected: tables filled, reply complete. Without an Anthropic key, skip and say so.
- [ ] **Step 3:** Update `README.md` and `CLAUDE.md` for `searches` and rupees. Show the diff.
- [ ] **Step 4:** Ask for approval to merge and push. After the push, ask the user to run `/deploy-check`, then run one real search on the live site.
