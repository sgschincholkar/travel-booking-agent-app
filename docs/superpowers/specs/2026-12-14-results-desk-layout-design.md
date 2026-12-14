# Design: Results desk layout (step 1 of 3)

Status: approved 14 Dec 2026, with design 1 "Weather first" and weather added

## Why

The screen prints the agent's reply as raw text in a small box, and long replies are cut off.
Travellers can't compare flights and hotels. Steps 2 (weather per city) and 3 (flight links)
need flight and hotel details as separate fields, so this step adds them.

## What you will see

```
+-----------------+--------------------------------------------+
| Ask             | DEL --------------------------------- BLR  |
| [ query box   ] | 20 Nov - 22 Nov, 1 traveller               |
| [ Search      ] |                                            |
|                 | Flights   Airline Departs Arrives  Price   |
| Try             |           ...one row per flight            |
| (example chips) | Hotels    Name, rating        per night    |
|                 |                                   total    |
|                 | > Full reply (this is what gets emailed)   |
|                 | [From] [To] [Subject]  [Email this plan]   |
+-----------------+--------------------------------------------+
```

On a phone the left panel stacks above the results.

## Goals

- Flights in a table, hotels in a list, cheapest flight marked.
- All prices in Indian rupees (INR), flights and hotels.
- Each hotel labelled "Price found for your dates" or "No price for your dates".
- The agent's reply shown as formatted text, not raw symbols.
- Email bar next to the results, with the same three fields as today.
- Replies no longer cut off.

## Not in this step

- Booking links (step 3).
- Picking a flight or hotel, trip total, booking.
- Follow-up chat, streaming, saved history.
- Changes to how the email looks. Note: tables in the email may arrive as raw symbols,
  because the email converter has table support switched off. Not tested.

## Approaches

| Approach | Trade-off |
|---|---|
| Format the reply text only | Small, but the layout changes with how the model writes, and steps 2 and 3 would redo it |
| **Server also sends flight and hotel data (picked)** | Medium, but the layout is stable and steps 2 and 3 build on it |
| Model writes its whole answer as data | Cleanest on screen, but slower, can invent prices, and the email would need rebuilding |

## How it works

1. The search tools already return structured results. The server saves them as JSON
   and collects them after the agent finishes.
2. `/api/query` keeps `thread_id` and `response`, and adds `searches`: a list of

   - flights: from, to, dates, travellers, and per flight: airline, flight number,
     departure and arrival time, duration, stops, price
   - hotels: location, dates, and per hotel: name, rating, review count, price per night,
     total price, website

3. The screen draws tables from `searches` and formats `response` below them.

The addition is safe for the current screen, which ignores unknown fields.

## Screen design (replaces the sketch above)

Design 1, "Weather first", from https://claude.ai/artifact/18AuDQ5mNguv46qwSmicEV: one centred column with
a rounded search box, two city weather cards, Flights / Hotels tabs with one plain list at a time,
an "Email this plan" button that reveals From, To and Subject, and the full reply folded below.

Changed after review of the first build (14 Dec 2026): the screen follows the user's screenshot of
option A (left search panel, flight table, hotel list, email bar at the bottom), with weather cards
above the route. Tabs from design 1 are gone. Flights now include up to one stop, and weather covers
at most seven days.

## Weather as an agent tool (added 14 Dec 2026)

`weather_finder` is the agent's third tool. The prompt tells the AI to call it on every trip search,
for the destination over the travel dates (first 7 days), and to call far-off dates "typical" weather.
The screen's weather boxes still read `/api/weather` directly. Both use `backend/backend/weather.py`.
This is an instruction to the AI, not a hard guarantee in code. Not yet checked with the real model.

## Weather (moved into this step)

- Source: Visual Crossing, key `VISUAL_CROSSING_API_KEY`, metric units.
- A card per city: temperature at take-off (origin) and at landing (destination), sky, day high and low.
- Stay days: high and low for each day at the destination.
- The screen asks again every hour. The server keeps each answer for one hour.
- Dates too far ahead return a statistical estimate (`source: stats`). The card then says
  "Typical for these dates", otherwise "Forecast".
- If weather fails, the card is left out and the results still show.

## Seen in real results (14 Dec 2026)

- Flight, hotel and weather field names match. A hotel can come back with no price and no website.
- Visual Crossing gives hourly temperatures for far dates only when estimates are requested, and
  then charges 24 records per day instead of 1.
- Bangalore hotel sellers seen: the hotel itself, Agoda, EaseMyTrip and smaller sites. No MakeMyTrip
  or Booking.com in the two hotels checked. Links go through google.com, and only some show the dates.

## Edge cases

| Case | Screen shows |
|---|---|
| Agent asks a question back (no search ran) | The reply, formatted and open. No tables. |
| A search fails | "Flight search failed" or "Hotel search failed". Never the raw error text, which can contain the search service key. |
| A hotel has no price | "No price for your dates" (does not prove it is sold out) |
| Same search run twice | Shown once |
| Several routes or dates | One section each |

## Also in this step

Switch the searches to India and rupees (`gl=in`, `currency=INR` in `tools.py`), and change the
dollar example in the agent's instructions to rupees.

Raise the reply limit (`max_tokens=4096` in `agent.py`), which is the cause of the cut-off replies.

## How it gets checked

- Automated tests for turning search results into `searches`, including the failure cases.
- Screen checked in the browser, wide and phone size, with sample data.
- After you approve a push: one real search on the live site.

The exact field names from the search service are from memory and get confirmed against a
real result during the build.

## Hotel availability (discussed 14 Dec 2026)

What the search service can tell us:

| Level | What it gives | Cost | Step |
|---|---|---|---|
| Hotel search | Whether a price is listed for your check-in and check-out dates | Already part of the search | 1 (the label) |
| Hotel details, one hotel | Each seller's price and link, often rooms and free-cancellation info | Probably one paid search per hotel | 3 |
| Reserve or confirm a room | Not offered by the service, per its docs | Needs a booking partner | Not planned |

- No "available / sold out" field is documented. A listed price is the only signal.
- A repeated search can return a saved copy up to 1 hour old.

## Planned for step 3: check and book (not built in this step)

1. **Check availability** button on each hotel. A panel opens on our site with each seller's
   price for the dates. The paid search runs only on click.
2. **Book** next to a price opens the seller's page in a new tab. Payment happens there.

Sellers may include the hotel's own website and booking sites such as Booking.com or
MakeMyTrip. Google decides which appear for each hotel. We cannot choose them.

Flight booking links are planned in the same step.

## Still unchecked

A live hotel search in rupees has not been run: the search key is not on this computer. It should
show:

- which sellers appear for Bangalore hotels
- whether the hotel details request respects the dates
- whether the new tab arrives with the dates filled in
- whether every hotel has its own website link

## Left to the builder

File split, styling details, choice of the text-formatting library.
