# Notes from Alec (requests for Jad)

Alec writes this file; Jad reads it. Alec never edits Jad's files.

## 1. Hooks (needed for What people are saying and the PWA)

Not on main yet. Until they land, `people/test.html` shows the panel on its own.

```html
<!-- index.html, in <head> after css/style.css -->
<link rel="stylesheet" href="people/people.css">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#0b1220">

<!-- index.html, in the panel right after <div id="rec"></div> -->
<section id="people" aria-label="What people are saying"></section>

<!-- index.html, last script, after js/ui.js -->
<script src="people/people.js"></script>
```

```js
// js/ui.js, last line inside A.setPlace(la, lo, label, k)
document.dispatchEvent(new CustomEvent('argus:place', { detail: { la, lo, label, scenario: A.S && A.S.id } }));
```

For the home-screen icon on iPhone, also add to `<head>`:
`<link rel="apple-touch-icon" href="people/icon-192.png">`

## 2. Evacuate only on an official order (js/model.js)

Right now `A.level` returns `evac` when a model score reaches 0.7. It should cap at `prep`
and return `evac` only when an official order covers the address:

- Live: an NWS alert with event "Evacuation Immediate" at the point (`A.pointAlerts`).
- Replays: `A.S.orders` (added on `alec/data`). Each order has `s` (who issued it), `area`,
  `t` (a Date, when it took effect), `c` [lat, lon] and `r` (km, a rough circle over the zones)
  and `l` (link). Evacuate when the replay time is at or after `t` and the address is within `r` of `c`.
  Milton check: Tampa Zone A shows Prepare before 2:30 PM Oct 7, Evacuate after, with the link.
- The verdict card should name the order and link it.

Airport Fire orders (OC Sheriff, Sept 9) are listed as a fact but have no exact time in the data,
so they are not in `orders` yet.

## 3. Optional: pins on the map

`people/people.js` fires `argus:people` with `detail.items` (each has `la`, `lo`, `kind`, `text`,
`source`, `url`). `js/map.js` may draw them; Alec will not touch map.js.

## 4. Keys on Vercel

`api/people.js` reads `TAVILY_API_KEY`, `ANTHROPIC_API_KEY` and optional `CLAUDE_MODEL`
(default `claude-haiku-5-5`). With no Tavily key, "Right now" shows a "not switched on" message and
no posts (replays still show labeled samples). Checked Dec 12: Vercel has no keys yet, so the live
site has never called Tavily. Don't add Alec's keys until he says so.

## 5. Tavily, tested locally first (branch `alec/tavily`)

We test Tavily locally before anything reaches Vercel:

    TAVILY_API_KEY=tvly-... node tools/people-check.js "Irvine, CA" 33.684 -117.826   # prints what Tavily finds
    TAVILY_API_KEY=tvly-... node tools/dev.js                                         # site + /api/people on :3000
    TAVILY_API_KEY=tvly-... ANTHROPIC_API_KEY=sk-ant-... node tools/keys-check.js     # both keys work? (free)

On Vercel the same key check is `GET /api/health` (once this branch is on main): `ready: true` means both work.

What changed in `api/people.js` after live tests (the old query returned truck crashes, ads and Zillow listings):
- County and state come from Nominatim (point rounded to about 1 km); queries name the town and county
  in plain words. "Orange County" is what surfaced the local Santa Ana wind posts.
- Searches: news (last day), social (Reddit, X, Instagram, Facebook, Nextdoor, last day), and a third
  social search over the past week only when fewer than 4 relevant results come back. 2 to 3 credits.
- A result is kept only if it names a hazard and the area (town, county, or e.g. SoCal); listings,
  job posts and directory pages are dropped. Dated items come first, newest first.
- Results are cached 15 minutes per town, so repeat demo lookups cost nothing.
- Social posts usually have no date ("time unknown"); an old one can contradict a newer report
  (Talco, TX: an undated "evacuate" post vs a dated "fire controlled, residents return"). Posts never
  change the verdict; "Still there?" votes and Claude's reading are how stale ones get caught.
- Not tested live yet: the Claude step (no Anthropic key in the test environment).
