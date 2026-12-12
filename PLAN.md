# Argus: shared build plan

> **Pivot under way:** see [PIVOT.md](PIVOT.md) for the prediction-first plan, hazard visuals and the Jad / Alec split. Where the two differ, PIVOT.md wins.

**Argus** watches over every US address: type an address, see the chance of each hazard over the next 7 days, a Stay / Prepare / Evacuate call, the evidence behind every number (with source link and timestamp), a single feed of alerts and news, and where to get help.

Hackathon prompt: Ready for Anything. **Submit by 1:00 PM PT, present ~2:00 PM.**

Pitch: *"Maps apps tell you there's a warning. Argus tells you how likely it is at your address, when it peaks, when it ends, and shows you the receipts."*

## How it works
1. User types an address. It's geocoded (OpenStreetMap Nominatim) and never stored.
2. The app pulls live data straight from the source: NWS alerts (api.weather.gov), USGS earthquakes (earthquake.usgs.gov GeoJSON feeds). Both allow browser CORS, so no backend is needed for these.
3. A risk model scores each hazard per day for 7 days: wildfire, smoke, hurricane, severe storms/tornadoes, flooding, heat, winter storm, earthquake, power outage. Active NWS alerts at the point set a floor on the score.
4. Thresholds: Stay (all < 30%), Prepare (any >= 30%), Evacuate (wildfire / hurricane / flood >= 70%). Heat, storms and quakes cap at Prepare. Never overrides official orders.
5. Every score lists its inputs: value, source link, and when it was true.
6. Optional backend (`/api/brief`): Claude + Tavily write a short cited brief by topic (weather and heat, fire and smoke, outages, road closures, destinations / where to go). Every fact links to its source with a timestamp.
7. "Get help": 911 / 211, safest direction away from the hazard, nearest shelters / cooling centers, official links.

## Tabs / modes
- **Live (Today):** real NWS + USGS data where hosted. Will often be quiet, which is accurate.
- **Replay: Airport Fire (OC, Sept 9-11 2024):** the local demo. Shows the app with something happening, under a Replay banner.
- **Replay: Hurricane Milton (Oct 2024):** "Would Argus have warned Tampa 3 days out?"
- **Replay: Ridgecrest earthquake (July 2019):** earthquakes can't be predicted, so we show aftershock risk (what USGS actually forecasts).

## Repo layout (static site, deploys to Vercel with no build step)
```
index.html          page shell
css/style.css       all styles
js/model.js         risk model, thresholds, receipts        (Data/Backend)
js/scenarios.js     replay + simulated scenario data        (Data)
js/map.js           d3 map, animations, hazard emblems      (Frontend)
js/ui.js            panel, tabs, feed, help, search         (Frontend)
js/live.js          NWS / USGS / geocoder fetches           (Backend)
data/geo.json       US states, nation, Canada/Mexico shapes
api/brief.js        Vercel function: Claude + Tavily brief  (Backend, optional)
legacy/v1.html      first prototype, kept for reference
```

## Who does what (one owner per file to avoid merge conflicts)
| Track | Owner | Files | Tasks |
|---|---|---|---|
| Frontend | Aetaru's Claude (project thread) | index.html, css/, js/map.js, js/ui.js | Dark scientific map, ocean detail, animated hurricane spiral / fire / quake ripples, hazard emblems, translucent panel, bunny-eared blue mascot, timeline scrubber |
| Data | Teammate 2 | js/scenarios.js, js/model.js | Accurate replay data for Airport Fire, Milton, Ridgecrest (tracks, dates, real source links + timestamps), road closures and destinations per replay, "why is this score low" text and links per hazard |
| Backend | Teammate 3 | js/live.js, api/brief.js | Live NWS alert polygons + point alerts, USGS quakes, Nominatim geocode, Vercel deploy, optional Claude+Tavily brief with keys in Vercel env vars (`ANTHROPIC_API_KEY`, `TAVILY_API_KEY`) |

Rules: work on a branch named after your track (`frontend`, `data`, `backend`), keep PRs small, merge to `main` often. `main` is what Vercel deploys.

## Timeline (PT)
- 11:00 scaffold + plan pushed (this)
- 11:45 redesigned frontend on main, Vercel live
- 12:15 replay data accurate, live feeds wired
- 12:30 feature freeze, rehearse demo
- 1:00 submit

## Honest limits (say these on stage)
- Risk percentages are a demo model, not a trained forecaster. Replays use real event facts and links; scores are modeled.
- Outage and road-closure maps mostly can't be read as data, so those rely on news reports that may be hours old.
- Earthquakes can't be predicted; Argus shows background and aftershock risk only.
- Address search uses OpenStreetMap; the address is not stored.
