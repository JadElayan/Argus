# Argus: what could hit your address this week, and what to do

Type a US address. Argus gives a **Stay, Prepare or Evacuate** call, the chance of each hazard for the
next 7 days, the official orders and alerts that cover that spot, and what people nearby are posting
right now. Every number and post links to its source.

Built in one day at **Claude x Tavily Build Day** (December 12, 2026) by Alec Isaacman and Jad Elayan.

**Run your own copy with your own keys: [SETUP.md](SETUP.md).**

## What it does

- **Verdict first.** Stay when every risk is under 30%, Prepare when any risk reaches 30%.
  **Evacuate only when an official order covers the address**: a county order or an NWS
  "Evacuation Immediate" alert, with a link to it. Argus's own scores never go past Prepare.
- **7-day outlook per hazard.** Fire weather, heavy rain, extreme heat, winter storms and damaging wind
  come from Google DeepMind's WeatherNext 2 ensemble (64 runs) and the ECMWF IFS ensemble (51 runs) via
  Open-Meteo: the chance is the share of runs that cross each hazard's threshold.
- **Official sources.** Live NWS alerts for the exact point, USGS earthquakes, and NOAA storm data,
  drawn on a terrain map with each alert's real shape.
- **What people are saying.** Tavily searches public posts (Reddit, X, Instagram, Facebook, Nextdoor,
  Threads) and local news for the town and county. A filter keeps only results that name a hazard
  and the area, and drops anything dated more than about a day back. Claude then turns each post into one short
  line: what, where and when. Posts are labelled as unchecked and never change the verdict.
- **Local news and official updates.** Tavily finds recent local news, .gov pages, power and road
  impacts, and past events for the hazards that rank highest at the address.
- **Replays** of Hurricane Milton (2024), the Airport Fire (2024) and the Ridgecrest earthquakes (2019),
  with real event facts and source links.

## How it's built

- Static site: `index.html`, `css/`, `js/`, `data/`. No build step. Leaflet map, d3.
- Serverless functions on Vercel in `api/`: `people.js` (Tavily + Claude) and `signals.js` (Tavily),
  sharing `lib/tavily.js` (timeouts, 15-minute cache) and `lib/guard.js` (only the app may call,
  rate limits).
- Free public data in the browser: NWS, USGS, NOAA, Open-Meteo, OpenStreetMap.
- Nothing is stored: no addresses, no searches, no accounts.

## Run it

- **Without keys:** `python3 -m http.server`, then open http://localhost:8000. Everything works except
  the two Tavily panels, which say they're switched off.
- **With keys:** see [SETUP.md](SETUP.md): get a Tavily key (free tier) and optionally an Anthropic key,
  put them in `.env.local`, run `node tools/dev.js`, and deploy to Vercel with the same keys.

## Limits

Risk numbers for hazards without a live forecast come from a demo model and are labelled. Outage and road
reports come from news and posts that can be hours old. Argus never replaces an official order:
in an emergency, call 911; for shelter and local help, call 211.
