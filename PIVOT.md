# Argus pivot: predict first, help second

**One line:** Argus takes the same AI weather models Google DeepMind and ECMWF run, reads them for *your* address, says how likely each hazard is over the next 3 to 10 days, checks that against what has really happened here before, and then uses Tavily to see what news, officials and neighbours are saying right now. Claude writes it up in plain English with sources. Every hazard is drawn at its real size, strength and direction on the map. Help (shelters, 911/211, routes) is still there, one tab over.

This file is the plan for that pivot. `PLAN.md` still describes the app as it stands; this file wins where they differ.

---

## TL;DR

- **Realistic:** using existing AI forecasts (Google **WeatherNext 2**, ECMWF **AIFS**, plus GFS and IFS ensembles) through the free Open-Meteo API, turning their ensemble spread into real probabilities per address, a small local "how often did this verify here" table, Tavily for live news and social signals, and Claude as the explainer.
- **Not realistic:** training our own global weather model (decades of data and big GPU clusters), or asking Claude to forecast weather from numbers. Claude explains; the weather models forecast.
- **Core forecast source: Google WeatherNext 2.** Confirmed Dec 12, 2026: Open-Meteo serves Google DeepMind's WeatherNext 2 as a 64-member ensemble, 15 days ahead, free for non-commercial use with no key (`https://ensemble-api.open-meteo.com/v1/ensemble?models=google_weathernext2_ensemble`). Argus counts how many members cross a hazard threshold to get the odds, and maps weather variables to hazards (wind plus low humidity = fire danger, heavy 24 h rain = flood risk, high max temperature = heat). ECMWF AIFS and GFS ensembles are cross-checks, and fill in what WeatherNext 2 doesn't output (wind gusts).
- **The headline for judges:** WeatherNext 2 is Google DeepMind's model, and Open-Meteo serves its 64-member ensemble for free (`models=google_weathernext2_ensemble`). So Argus really is "DeepMind-style prediction, made personal", not a mock.
- **Tavily today:** `api/people.js` (Alec's) already calls Tavily, but **no API keys are set on Vercel** (checked: the `argus` project has zero environment variables), so the live site never actually uses it. Step one is adding the keys.
- **Split (Jad's call):** Alec owns Tavily: setup, keys and all the backend that uses it. Jad owns the UI, the hazard visuals and the rest. Details in "Who does what".

---

## Realistic vs not

| Idea | Verdict | Why |
|---|---|---|
| Train our own global AI weather model like GraphCast/GenCast/WeatherNext | ❌ Not in a hackathon, not in months | Trained on ~40 years of global reanalysis on large TPU/GPU clusters. |
| Use Claude to predict the weather from data | ❌ | Language models are not reliable at numerical forecasting. Use them to reason over and explain model output. |
| Pull AI and physics ensemble forecasts for any US address | ✅ Hours | Open-Meteo Ensemble API, no key for non-commercial use, browser CORS works. |
| Turn ensemble spread into hazard probabilities | ✅ Hours | "41 of 64 WeatherNext members show 24 h rain over 2 in on Tuesday" is a real 64% probability. |
| Local tuning from history ("when this was forecast here, what happened") | ✅ A day for a first version | NWS warning archive (Iowa Environmental Mesonet) plus NOAA Storm Events give past warnings and reported impacts by county. |
| Tavily for live news, social posts and official pages per address and hazard | ✅ Hours, code partly exists | `api/people.js` already does social plus local news. Extend it to forecasts and official pages. |
| Claude brief: plain-English summary with every claim cited | ✅ Hours | One Vercel function, Haiku 5.5 is cheap. |
| Proof via replays: "Argus would have flagged Milton N days early" | ✅ with care | Use what forecasts said at the time (Open-Meteo Historical Forecast / Previous Runs APIs, NHC archives). Never backfill with hindsight. |
| Earthquake prediction | ❌ Nobody can | Keep USGS aftershock forecasts only, and say so. |

---

## Architecture

```
Browser (static site on Vercel)
  index.html, css/, js/*, js/viz/*  map, hazard visuals, timeline, verdict, help (Jad)
  js/forecast.js  (new, Jad)        calls /api/forecast, falls back to the browser calling Open-Meteo
        │
        ▼
Vercel functions (/api, Node, keys stay server-side)
  api/forecast.js (new, Jad)        Open-Meteo ensembles + NWS + SPC/NHC  →  per-day hazard probabilities
  api/signals.js  (new, Alec)       Tavily: news, social, official pages per address + hazard
  api/people.js   (Alec, exists)    Tavily + Claude: what people are saying (map pins)
  api/brief.js    (new, Alec)       Claude: reads forecast + signals, writes the cited brief
  lib/tavily.js   (new, Alec)       one shared Tavily helper with caching and a credit budget
        │
        ▼
Sources
  Open-Meteo Ensemble API     WeatherNext 2 (64 members), ECMWF AIFS + IFS (51), GFS (31). 15 days.
  api.weather.gov             active alerts, gridpoint forecast, Evacuation Immediate
  SPC / NHC                   convective outlooks days 1 to 8, tropical cones
  IEM + NOAA Storm Events     past warnings and impacts, for local tuning (offline script)
  Tavily                      live news, social, official county/city pages
  Claude (Anthropic API)      explanation only
```

### The forecast engine (`api/forecast.js`)

Request: `GET /api/forecast?la=&lo=` (address is never logged or stored).

1. **Primary: WeatherNext 2.** Call `https://ensemble-api.open-meteo.com/v1/ensemble` with `models=google_weathernext2_ensemble` (64 members, 6-hourly, 15 days; hourly vars `temperature_2m, precipitation, snowfall, wind_speed_10m, relative_humidity_2m`). This works straight from the browser (CORS allowed, no key), so `js/forecast.js` calls it directly first; `api/forecast.js` adds caching later. **Cross-checks:** add `ecmwf_aifs025_ensemble,gfs025_ensemble` in the same request, `forecast_days=10`, `timezone=auto`, hourly `temperature_2m, precipitation, snowfall, wind_speed_10m, wind_gusts_10m, relative_humidity_2m` (not every model has every variable; WeatherNext 2 has no gusts, so use the others for gusts). Check the exact model ids in the model picker at open-meteo.com/en/docs/ensemble-api before coding; only the WeatherNext id is confirmed here.
2. For each day and hazard, count members over a threshold. That fraction is the probability. Start with fixed thresholds, then tune locally:

| Hazard | Member "hit" for a day | Notes |
|---|---|---|
| Damaging wind | max gust ≥ 58 mph | NWS High Wind Warning level |
| Fire weather | RH ≤ 15% and sustained wind ≥ 25 mph for 3+ hours | close to Red Flag criteria; blend in NWS Fire Weather Watch |
| Heavy rain / flood | 24 h rain ≥ local 2-year amount (fallback 2 in) | flood needs terrain too: blend in NWS flood alerts |
| Extreme heat | max temp ≥ local 95th percentile (fallback 100°F) | |
| Winter storm | 24 h snow ≥ 6 in, or min temp ≤ 10°F | |
| Severe storms | SPC outlook category at the point (days 1 to 8) | ensembles don't resolve thunderstorms well |
| Hurricane | NHC cone + share of members with wind ≥ 39 mph | |
| Earthquake | USGS aftershock forecast only | not predictable |

3. Blend models with equal weight to start (members are pooled, so the bigger ensemble counts more; that's fine for v1). Report agreement: "all three models agree" vs "only GFS shows it".
4. Active NWS alerts set a floor, exactly as `js/model.js` does today. **Evacuate only on an official order** (Alec's rule in `notes/alec.md`), never from a forecast.
5. Apply the local tuning table (below) if one exists for the county.
6. Cache the response for 30 minutes per 0.1° grid cell (`Cache-Control: s-maxage=1800`). Open-Meteo runs update every 6 to 12 hours anyway.

**Response contract** (Alec builds the UI against this; Jad keeps it stable):

```json
{
  "asOf": "2026-12-12T21:00:00Z",
  "place": { "la": 33.68, "lo": -117.83 },
  "models": [{ "id": "google_weathernext2_ensemble", "name": "Google WeatherNext 2", "members": 64, "run": "2026-12-12T12:00Z" }],
  "days": ["2026-12-12", "..."],
  "hazards": [{
    "k": "wind",
    "p": [0.05, 0.12, 0.64, 0.71, 0.30, 0.10, 0.05, 0.02, 0.02, 0.01],
    "peak": { "day": 3, "p": 0.71, "value": "gusts 62 mph" },
    "agree": "3 of 3 models",
    "tuned": { "hits": 3, "of": 10, "note": "When High Wind Warnings were issued here since 2015, damaging gusts were reported 3 times out of 10." },
    "why": [{ "text": "46 of 64 WeatherNext members show gusts over 58 mph on Tue", "src": "Open-Meteo / Google WeatherNext 2", "url": "https://open-meteo.com/en/docs/google-weathernext-api", "at": "2026-12-12T12:00Z" }]
  }],
  "official": [{ "event": "High Wind Watch", "url": "https://api.weather.gov/alerts/...", "until": "..." }],
  "level": "prep"
}
```

### Local tuning (`tools/calibrate.py` → `data/calibration.json`)

An offline script, run once and committed. No training in the browser or on Vercel.

- Pull past NWS warnings for each county from the Iowa Environmental Mesonet VTEC archive, and impacts from NOAA Storm Events (damage, injuries, flood reports).
- For each county and warning type: how often a warning was followed by a reported impact. Store `{ "CA059": { "wind": { "hits": 3, "of": 10 } } }`.
- v1 is just these hit rates, shown as context ("verified 3 of 10 times here"). v2, if there's time: a small logistic regression per region that takes the ensemble probability plus month and nudges it up or down. Both are honest and explainable on stage.
- Start with the counties we demo: Orange County CA (CA059), Los Angeles (CA037), Hillsborough FL (FL057), Pinellas (FL103).

### Tavily, used heavily (`lib/tavily.js`, `api/signals.js`, `api/people.js`)

Tavily is how Argus moves from "the weather at your coordinates" to "what this means for you, here, now".

| Use | Tavily call | Feeds |
|---|---|---|
| Local news about the forecast hazard | `search`, `topic: "news"`, `time_range: "day"` or `"week"`, query `"<city> <hazard words>"` | brief, feed |
| What people are saying | `search` with `include_domains: reddit.com, x.com, instagram.com, nextdoor.com` | map pins (`api/people.js`, exists) |
| Official local pages | `search` with `include_domains` set to county/city/.gov sites, then `extract` the top 2 pages | brief: evacuation zones, sandbag sites, cooling centres, school closures |
| Utility and road impacts | `search` for `"<utility> power shutoff <city>"`, `"<city> road closure"` | brief, help tab |
| Past events at this place | `search`, no time range, `"<city> <hazard> damage <year>"` | brief: "last time this happened here..." |

Rules:
- One shared helper (`lib/tavily.js`) with a per-request timeout, `search_depth: "basic"` (1 credit) by default, and an in-memory cache keyed by town + hazard for 15 minutes so the same demo search doesn't burn credits.
- Only query hazards whose forecast probability is ≥ 20%, plus a single "general" query. That keeps a lookup to about 3 to 5 credits.
- Every item keeps its URL and publish time. Claude may only state what a source says, and links it.
- With no key, return `unavailable: "off"`, never invented posts (same as `api/people.js` today).

### Claude as the explainer (`api/brief.js`)

`POST /api/brief` with the forecast JSON and the Tavily signals. Claude (default `claude-haiku-5-5`, override with `CLAUDE_MODEL`) returns:

```json
{ "headline": "Strong Santa Ana winds likely Tuesday to Wednesday",
  "level": "prep",
  "bullets": [{ "text": "Gusts over 60 mph are likely Tuesday night (71%).", "cite": [0] }],
  "doNow": ["Charge phones and power banks", "Bring in patio furniture"],
  "sources": [{ "title": "...", "url": "...", "at": "..." }] }
```

Prompt rules: use only the numbers and sources given; every bullet cites at least one source; never say Evacuate unless an official order is in the input; say how sure the models are; plain words a grandparent can read.

---

## Screens (what changes in the UI)

1. **Main view becomes "What's coming"**: a 10-day strip per hazard with the probability per day, colour by level, confidence label ("models agree" / "models split"). Tap a day to see the "why" list and the map for that day.
2. **Verdict card stays on top** (Stay / Prepare / Evacuate), now driven by real probabilities, with the Claude headline under it.
3. **Brief panel**: Claude's summary with source chips (the existing "Backed by" style).
4. **What people are saying** stays (Alec's panel), now fed by live Tavily once keys exist.
5. **Help** moves to the second tab: 911/211, shelters, official links, safest direction.
6. **Replays become proof**: each replay shows "Argus would have flagged this N days before", from forecasts issued at the time.

## Hazard visuals: show how big, how strong and where it's going

**Problem:** in the demo video a hurricane was a small spinning icon. It didn't show that Milton was hundreds of miles wide, how strong it was, or how fast it was heading for Tampa. Every hazard should be drawn at its **real size on the map**, coloured by **strength**, with its **motion** over the forecast days. The base is Alec's Leaflet map now on `main` (Esri World Topo tiles, layer groups `alert`, `order`, `zone`, `track`, `q`, `mk`, `pin` in `js/map.js`). Everything below is Leaflet polygons, polylines, circles and a little canvas, so it fits that stack with no new map library.

### Hurricanes and tropical storms

| Visual | How it looks | Data |
|---|---|---|
| Forecast track | solid line for the past track, dashed for the forecast, a dot per 12 h labelled with day and time | NHC forecast track (live); NHC best track / HURDAT2 for replays |
| Cone of uncertainty | translucent white cone over the track, like NHC's, with "the centre could be anywhere in here" tooltip | NHC GIS cone polygons (live); NHC advisory archive for replays |
| Wind field | three nested shapes around the centre: tropical-storm winds (39+ mph, yellow), 58+ mph (orange), hurricane winds (74+ mph, red). Drawn per quadrant, so a lopsided storm looks lopsided | NHC wind radii (34/50/64 kt per quadrant) in the advisory and best-track data |
| Category colour and size | the eye marker coloured by Saffir-Simpson category, with "Cat 4 · 140 mph" next to it | advisory intensity |
| Motion | arrow ahead of the eye with "NE at 16 mph", and a play button that animates the storm and its wind field along the forecast days, in sync with the timeline | advisory motion; interpolate between 12 h points |
| Arrival at your address | on the timeline: "Tropical-storm winds could arrive Wed 2 PM (60%)" | NHC wind-speed probabilities, or our ensemble wind counts |
| Surge (stretch) | blue shading for storm-surge warning areas | NWS Storm Surge Warning polygons |

Live NHC JSON is blocked by CORS in the browser (we found this earlier), so a small server function fetches it.

### Wildfires

| Visual | How it looks | Data |
|---|---|---|
| Perimeter | real fire outline, filled dark red, with acres and containment ("Airport Fire · 23,500 acres · 11% contained") | NIFC WFIGS current perimeters (ArcGIS GeoJSON, CORS works) |
| Hot spots | small orange dots where satellites saw heat in the last 24 h | NASA FIRMS (needs a free map key) |
| Spread direction | a fan-shaped wedge pushing out from the perimeter downwind, length scaled by wind speed, labelled "wind NE 35 mph, spread toward..." | forecast wind from the ensemble at the fire's location |
| Smoke | a soft grey plume drawn downwind, darker where thicker | NOAA HMS smoke polygons (today); forecast wind for the next days |
| Evacuation zones | dashed red outlines, already in `js/map.js` (`order` layer) | county orders, NWS "Evacuation Immediate" |

### Floods, heavy rain, heat, winter, wind

| Hazard | How it looks | Data |
|---|---|---|
| Flood / heavy rain | blue area shading by rain amount for the selected day, darker = more; exact NWS flood warning shapes on top | WPC excessive rainfall outlook (days 1 to 5); ensemble rain at a grid of points; NWS polygons |
| Heat | yellow to deep red shading by heat level | NWS HeatRisk; ensemble max temperature |
| Winter storm | white to purple shading by snow amount | WPC winter outlooks; ensemble snowfall |
| Damaging wind / Santa Anas | animated wind streaks across the area, faster and redder where gusts are stronger | ensemble gusts on a coarse grid |
| Severe storms | SPC outlook categories as nested coloured areas (already partly in `js/live.js`) | SPC day 1 to 8 outlooks |
| Earthquake | rings sized by magnitude, plus a shaded aftershock-likelihood zone | USGS (exists today) |

### Shared rules for every hazard

- **Real scale.** Draw the area, not an icon. Keep the emblem only as a small label on the shape, and when zoomed far out.
- **One colour scale for strength** across hazards: yellow (be aware), orange (prepare), red (dangerous), purple (extreme). Hazard type shows by the emblem and outline, not by a different palette.
- **Time slider drives the map.** Dragging the "What's coming" timeline moves the storm, grows the fire wedge and changes the rain shading for that day. A play button animates it.
- **Your address stays visible**, with a line to the nearest edge of the hazard: "Hurricane-force winds 85 mi away, closing at 16 mph."
- **Every shape has a source** in its tooltip (NHC advisory 16, 2 PM CDT; NIFC, updated 1 h ago).
- **Readable for grandparents:** a one-line caption under the map that says what the picture means.
- **Replays use the same code**, fed by archived data, so the Milton replay shows the real cone and wind field as NHC issued them each day.

### Who owns hazard visuals

**Jad** owns all of it: the drawing (`js/map.js`, new `js/viz/storm.js`, `js/viz/fire.js`, `js/viz/area.js`, `css/style.css`) and the data feeding it (`api/storms.js` for the CORS-blocked NHC feed, NIFC/HMS/WPC fetches in `js/live.js`, replay cones and wind radii in `js/scenarios.js`). Alec doesn't need to touch any of it.

**Shape contract** for the visuals, so the data and the drawing can be built separately:

```json
{ "storms": [{
    "id": "AL142024", "name": "Milton", "cat": 4, "windMph": 140, "pressureMb": 920,
    "motion": { "dir": "NE", "deg": 45, "mph": 16 },
    "past": [[22.5, -94.8, "2024-10-06T12:00Z"]],
    "forecast": [{ "at": "2024-10-08T12:00Z", "c": [25.0, -84.8], "windMph": 145,
                   "radii": { "34": [210, 180, 120, 160], "50": [90, 80, 50, 70], "64": [40, 35, 25, 30] } }],
    "cone": { "type": "Polygon", "coordinates": [] },
    "src": { "name": "NHC advisory 16", "url": "https://www.nhc.noaa.gov/", "at": "2024-10-08T21:00Z" } }],
  "fires": [{ "name": "Airport Fire", "acres": 23500, "contained": 11, "perimeter": { "type": "Polygon", "coordinates": [] },
              "wind": { "deg": 45, "mph": 35 }, "src": { "name": "NIFC WFIGS", "url": "...", "at": "..." } }],
  "areas": [{ "k": "flood", "day": 2, "level": "orange", "shape": { "type": "Polygon", "coordinates": [] }, "src": { } }] }
```

Radii are nautical miles per quadrant in NE, SE, SW, NW order, as NHC publishes them.

**Order of work:** (1) storm wind field + cone + animated track, because it fixes the weakest moment in the video; (2) fire perimeter + spread wedge + smoke, for the Orange County story; (3) area shading for rain, heat and wind.

---

## Phases

**Phase 0, before the 2 PM presentation (about 30 minutes, keep it safe):**
- Alec adds the Tavily and Anthropic keys on Vercel (checklist below) and redeploys, so "What people are saying" is live, not sample data.
- On stage, tell the pivot story with this plan: "today's scores are a demo model; next we wire in Google WeatherNext 2 and ECMWF AIFS ensembles, which are free and public." Don't merge risky code minutes before presenting.

**Phase 1, in parallel:**
- Alec: `lib/tavily.js`, `api/signals.js` (news, official pages, utilities, roads, past events), `api/people.js` moved onto the shared helper.
- Jad: storm visuals first (cone, wind field, animated track, motion arrow) on Alec's Leaflet map, using the Milton replay data; then `api/forecast.js` with WeatherNext 2 + AIFS + GFS ensembles.

**Phase 2:**
- Alec: `api/brief.js` (Claude reads the forecast + Tavily signals and writes the cited brief).
- Jad: "What's coming" 10-day timeline as the main view, time slider driving the map, fire perimeter + spread wedge + smoke.

**Phase 3, proof and tuning:**
- Jad: replays that show "flagged N days early" from archived forecasts; area shading for rain, heat and wind.
- Alec (suggested): `tools/calibrate.py` and `data/calibration.json` for the demo counties.

---

## Who does what (one owner per file)

Set by Jad: **Alec owns Tavily** (setup, API keys, backend). **Jad owns the UI** (including hazard visuals) and the rest. The items marked *suggested* were assigned to keep the load even; swap them if you like.

Same rules as before: branches `jad/<feature>` and `alec/<feature>`, small PRs into `main`, never edit the other person's files. Ask in `notes/alec.md` (Alec → Jad) or `notes/jad.md` (Jad → Alec).

| Owner | Files | Work |
|---|---|---|
| **Alec**: Tavily and the backend that uses it | `lib/tavily.js` (new), `api/signals.js` (new), `api/people.js`, `people/*`, `api/brief.js` (new, *suggested*), `tools/calibrate.py` + `data/calibration.json` (new, *suggested*), `notes/alec.md` | Tavily and Anthropic keys on Vercel; every Tavily call (news, social, official pages, utilities, roads, past events) with caching and a credit budget; What people are saying; the Claude brief, since it is mostly built from Tavily results; the local "how often did it verify here" table |
| **Jad**: UI, hazard visuals, forecast data | `index.html`, `css/style.css`, `js/ui.js`, `js/map.js`, `js/viz/*` (new), `js/sprite.js`, `js/mascot.js`, `js/demo.js`, `manifest.webmanifest`, `api/forecast.js` (new, *suggested*), `api/storms.js` (new), `js/forecast.js` (new), `js/model.js`, `js/live.js`, `js/scenarios.js`, `PIVOT.md`, `PLAN.md`, `notes/jad.md` | "What's coming" timeline, verdict, brief panel, help tab, all hazard visuals, the ensemble forecast engine and its data, replays as proof |
| Shared, by PR only | `README.md`, `vercel.json` | Talk in the PR before merging |

Why the forecast engine sits with Jad: its output is exactly what the timeline and the map draw, so one person owns the contract on both sides. Alec's work is self-contained behind `/api/signals` and `/api/brief`.

**Hand-off points:**
1. Alec ships `/api/signals?la=&lo=&town=&hazards=wind,fire` early, returning `{ asOf, items: [{ kind, hazard, title, text, url, source, publishedAt }] }`, with a sample response for when the key is missing, so Jad can build the feed and brief panel against it.
2. Jad commits `data/sample-forecast.json` (the forecast contract above, filled in for Irvine), so Alec can build `api/brief.js` against it before `api/forecast.js` is live.
3. `api/brief.js` takes `{ forecast, signals }` and returns the brief JSON above. `js/ui.js` fires `argus:forecast` and listens for `argus:brief`, the same way it handles `argus:place` today.

---

## Setup checklist (Alec)

1. **Tavily key**: sign up at app.tavily.com, copy the API key (`tvly-...`). Free plan: 1,000 credits a month, no card. Basic search = 1 credit, advanced = 2, extract = 1 credit per 5 URLs. At ~3 to 5 credits per address lookup that's roughly 200 to 300 lookups a month, so keep the cache on. If the Claude x Tavily Build Day gives event credits, ask the organisers to load them on this key.
2. **Anthropic key**: create one at platform.claude.com (Settings → API keys) and add a few dollars of credit. Haiku 5.5 costs $0.10 per million input tokens and $0.50 per million output, so a brief is a fraction of a cent. Sonnet 5.5 is $2 / $10 if we want better writing.
3. **Vercel environment variables**, project **`argus`** (Settings → Environment Variables). It has none right now.

   | Name | Value | Environments |
   |---|---|---|
   | `TAVILY_API_KEY` | `tvly-...` | Production and Preview |
   | `ANTHROPIC_API_KEY` | `sk-ant-...` | Production and Preview |
   | `CLAUDE_MODEL` (optional) | `claude-haiku-5-5` | Production and Preview |

   Preview matters because every PR gets a preview deploy. Add Development too if anyone runs `vercel dev` locally. **Redeploy after adding** (Deployments → latest → Redeploy); env changes don't apply to existing deploys. Never put keys in the repo or in browser code.
4. **Open-Meteo**: nothing to set up. Free for non-commercial use with no key: 600 calls a minute, 5,000 an hour, 10,000 a day. Data is CC BY 4.0, so show "Weather data by Open-Meteo.com" and the model names on screen. If Argus ever goes commercial, it needs their paid API key.
5. **Vercel limits on Hobby**: functions can run up to 300 s (we aim for under 10 s), 2 GB memory, 4.5 MB response cap. Plenty.

---

## Honest limits (say these on stage)

- Argus doesn't run its own global model. It reads Google's, ECMWF's and NOAA's public AI and physics ensembles, and that is the point: personalising the best forecasts, not competing with them.
- Probabilities from ensembles are about the weather, not damage. Local tuning says how often similar warnings here turned into real impacts, from a short history.
- Thunderstorms, flash floods and fire spread are hard to forecast days out; Argus says when confidence is low.
- News and social posts can be wrong or hours old. Every item links to its source; official orders always win.
- Earthquakes can't be predicted.

## Sources checked for this plan (Dec 12, 2026)

- Open-Meteo Ensemble API and models: https://open-meteo.com/en/docs/ensemble-api
- WeatherNext 2 on Open-Meteo: https://open-meteo.com/en/docs/google-weathernext-api and https://openmeteo.substack.com/p/google-weathernext-2-is-available
- Open-Meteo terms and limits: https://open-meteo.com/en/terms
- Tavily credits: https://docs.tavily.com/documentation/api-credits
- Claude API pricing: https://platform.claude.com/docs/en/about-claude/pricing
- Vercel function limits: https://vercel.com/docs/functions/limitations
- NHC GIS (cones, wind radii, tracks): https://www.nhc.noaa.gov/gis/
- NIFC WFIGS fire perimeters: https://data-nifc.opendata.arcgis.com/
- NOAA HMS smoke: https://www.ospo.noaa.gov/products/land/hms.html
