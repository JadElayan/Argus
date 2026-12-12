/* Argus: what news, officials and local reports say about this place. Owner: Alec.
   GET /api/signals?la=&lo=&label=<town, state>&hazards=wind,fire,flood
   Returns { asOf, place, items: [{ group, hazard, title, text, url, source, publishedAt }] }
     group: news (local news on each hazard), official (.gov / county / city pages),
            impacts (power shutoffs, road closures), past (what happened here before).
   Uses Tavily only: every item is a real page with its URL. Claude is not called here (see the brief).
   Budget: at most 3 hazards + 4 shared searches = 7 basic credits, cached 15 min per town + hazard.
   With no key, returns unavailable: 'off' and no items (never invented). Nothing is stored or logged. */

const T = require('../lib/tavily');
const G = require('../lib/guard');
const BUDGET_MS = 8000;

const WORDS = {
  fire: 'wildfire OR "brush fire" OR "red flag warning" OR evacuation',
  wind: '"high wind" OR "Santa Ana winds" OR "wind advisory" OR "downed trees"',
  flood: 'flooding OR "flash flood" OR "storm drain" OR sandbags',
  rain: '"heavy rain" OR flooding OR "flash flood" OR mudslide',
  heat: '"heat advisory" OR "excessive heat" OR "cooling center"',
  snow: '"winter storm" OR snow OR ice OR "road closures"',
  hurricane: 'hurricane OR "tropical storm" OR "storm surge" OR evacuation',
  quake: 'earthquake OR aftershock OR "shaking reported"',
  storm: 'storm OR thunderstorm OR tornado OR "severe weather"'
};
const ALL = Object.keys(WORDS);
const ANY = 'wildfire OR flooding OR storm OR "power outage" OR evacuation OR earthquake OR "heat advisory"';
const NEWS_SKIP = ['youtube.com', 'facebook.com', 'tiktok.com', 'pinterest.com'];

/* Utilities and road agencies by state, so power and road results come from the people who run them. */
const LOCAL_DOMAINS = {
  CA: ['sce.com', 'sdge.com', 'pge.com', 'ladwp.com', 'dot.ca.gov', 'quickmap.dot.ca.gov', 'chp.ca.gov'],
  FL: ['fpl.com', 'duke-energy.com', 'tampaelectric.com', 'fdot.gov', 'fl511.com'],
  TX: ['oncor.com', 'centerpointenergy.com', 'aepnet.org', 'txdot.gov', 'drivetexas.org'],
  NY: ['coned.com', 'nationalgridus.com', 'dot.ny.gov', '511ny.org'],
  LA: ['entergy.com', 'cleco.com', 'dotd.la.gov'],
  NC: ['duke-energy.com', 'ncdot.gov'], SC: ['duke-energy.com', 'dominionenergy.com', 'scdot.org'],
  GA: ['georgiapower.com', 'dot.ga.gov'], AZ: ['aps.com', 'srpnet.com', 'azdot.gov'],
  WA: ['pse.com', 'seattle.gov', 'wsdot.wa.gov'], OR: ['portlandgeneral.com', 'pacificpower.net', 'oregon.gov']
};
const STATES = { alabama:'AL',alaska:'AK',arizona:'AZ',arkansas:'AR',california:'CA',colorado:'CO',connecticut:'CT',delaware:'DE',florida:'FL',georgia:'GA',hawaii:'HI',idaho:'ID',illinois:'IL',indiana:'IN',iowa:'IA',kansas:'KS',kentucky:'KY',louisiana:'LA',maine:'ME',maryland:'MD',massachusetts:'MA',michigan:'MI',minnesota:'MN',mississippi:'MS',missouri:'MO',montana:'MT',nebraska:'NE',nevada:'NV','new hampshire':'NH','new jersey':'NJ','new mexico':'NM','new york':'NY','north carolina':'NC','north dakota':'ND',ohio:'OH',oklahoma:'OK',oregon:'OR',pennsylvania:'PA','rhode island':'RI','south carolina':'SC','south dakota':'SD',tennessee:'TN',texas:'TX',utah:'UT',vermont:'VT',virginia:'VA',washington:'WA','west virginia':'WV',wisconsin:'WI',wyoming:'WY' };

/* City, county and state for the point (OpenStreetMap Nominatim, 1.5 s cap, cached per rounded point). */
const placeCache = new Map();
async function where(la, lo) {
  const k = la.toFixed(2) + ',' + lo.toFixed(2);
  if (placeCache.has(k)) return placeCache.get(k);
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 1500);
  let out = null;
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&addressdetails=1&lat=${la}&lon=${lo}`,
      { headers: { 'user-agent': 'Argus-hackathon/1.0', 'accept-language': 'en' }, signal: ac.signal });
    if (r.ok) {
      const a = (await r.json()).address || {};
      out = { city: a.city || a.town || a.village || a.hamlet || null, county: a.county || null,
        state: STATES[String(a.state || '').toLowerCase()] || null };
    }
  } catch (e) { out = null; } finally { clearTimeout(t); }
  if (placeCache.size > 300) placeCache.clear();
  placeCache.set(k, out);
  return out;
}

const norm = s => String(s || '').toLowerCase();
/* True when a power or road page is really about this town or county: the place is in the title, or it is near the top of
   the text and the title is about an outage or closure. Video pages are skipped, since their text is mostly other headlines. */
/* News is kept when it names the city, or the state (so a same-named county elsewhere, like Orange County FL, drops out). */
function inState(r, city, stateName) {
  if (/\/video/i.test(r.url || '')) return false;
  const t = norm(r.title) + ' ' + norm(r.content).slice(0, 600);
  return t.includes(norm(city)) || (stateName && t.includes(stateName)) || (stateName === 'california' && /southern california|socal|southland/.test(t));
}
const IMPACT_RE = /outage|shutoff|psps|power|closure|closed|road|freeway|highway|lane|evacuat|school/i;
function mentions(r, names) {
  if (/\/video/i.test(r.url || '')) return false;
  const title = norm(r.title), top = norm(r.content).slice(0, 400);
  const inTitle = names.some(n => n && title.includes(n));
  const inTop = names.some(n => n && top.includes(n));
  return (inTitle && IMPACT_RE.test(title + ' ' + top)) || (inTop && IMPACT_RE.test(title));
}

const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

function shape(r, group, hazard) {
  const t = Date.parse(r.published_date || '');
  return {
    group, hazard: hazard || null,
    title: clip(r.title, 140), text: clip(r.content, 280),
    url: r.url, source: T.host(r.url),
    publishedAt: isFinite(t) ? new Date(t).toISOString() : null
  };
}

async function signals(q, env, now = Date.now(), gate = null) {
  const la = Number(q.la), lo = Number(q.lo);
  if (q.la == null || q.lo == null || q.la === '' || q.lo === '' || !isFinite(la) || !isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return { status: 400, body: { error: 'la and lo must be numbers' } };
  const asOf = new Date(now).toISOString();
  const town = clip(String(q.label || '').replace(/[^\p{L}\p{N} ,.'-]/gu, ''), 80).replace(/\s+area$/i, '').replace(/^near /i, '');
  if (!env.TAVILY_API_KEY) return { status: 200, body: { asOf, place: town || null, unavailable: 'off', items: [] } };
  if (!town || /^(coordinates|map point)$/i.test(town)) return { status: 200, body: { asOf, place: null, unavailable: 'place', items: [] } };

  /* Everything below spends Tavily credits (see lib/guard.js). */
  if (gate && !gate()) return { status: 429, body: { asOf, place: town, unavailable: 'busy', items: [] } };

  let hz = String(q.hazards || '').toLowerCase().split(/[\s,]+/).filter(h => WORDS[h]);
  hz = [...new Set(hz)].slice(0, 3);
  const key = env.TAVILY_API_KEY, ms = 4500;

  /* Make every search local: city, county and state from the point, falling back to the label. */
  const geo = await where(la, lo) || {};
  const m = town.match(/^([^,]+)(?:,\s*([A-Za-z]{2}))?/) || [];
  const city = geo.city || (m[1] || town).trim();
  const state = geo.state || (m[2] ? m[2].toUpperCase() : null);
  const county = geo.county || null;
  const here = [`"${city}"`, county ? `"${county}"` : '', state || ''].filter(Boolean).join(' ');
  const names = [norm(city), county ? norm(county).replace(/ county$/, ' county') : null];
  const local = r => mentions(r, names);
  const stateName = state ? (Object.keys(STATES).find(k => STATES[k] === state) || null) : null;
  const newsLocal = r => inState(r, city, stateName);
  const IMPACT = '"power outage" OR "power shutoff" OR "PSPS" OR "road closed" OR "road closure" OR "lane closure" OR "school closed"';

  const jobs = hz.map(h => ({ group: 'news', hazard: h, filter: newsLocal,
    run: () => T.search(key, { query: `${here} ${WORDS[h]}`, topic: 'news', time_range: 'week', exclude: NEWS_SKIP, max: 6, ms }) }));
  if (!hz.length) jobs.push({ group: 'news', hazard: null, filter: newsLocal,
    run: () => T.search(key, { query: `${here} ${ANY}`, topic: 'news', time_range: 'week', exclude: NEWS_SKIP, max: 6, ms }) });
  jobs.push({ group: 'official', hazard: null,
    run: () => T.search(key, { query: `${here} emergency alert evacuation shelter ${hz.join(' ')}`.trim(), topic: 'general', time_range: 'month', domains: ['*.gov', '*.us'], max: 6, ms }) });
  /* Power and roads: local news that names the town or county, plus the state's utilities and road agency. Non-local results are dropped. */
  jobs.push({ group: 'impacts', hazard: null, filter: local,
    run: () => T.search(key, { query: `${here} ${IMPACT}`, topic: 'news', time_range: 'week', exclude: NEWS_SKIP, max: 8, ms }) });
  if (state && LOCAL_DOMAINS[state]) jobs.push({ group: 'impacts', hazard: null, filter: local,
    run: () => T.search(key, { query: `${city} ${county || ''} power outage OR shutoff OR road closure`, topic: 'general', time_range: 'week', domains: LOCAL_DOMAINS[state], max: 6, ms }) });
  jobs.push({ group: 'past', hazard: null,
    run: () => T.search(key, { query: `${here} ${hz[0] ? hz[0] : 'disaster'} damage history past years`, topic: 'general', max: 4, ms }) });

  const t0 = Date.now();
  const settled = await Promise.race([
    Promise.allSettled(jobs.map(j => j.run())),
    new Promise(r => setTimeout(() => r(null), BUDGET_MS))
  ]);
  if (!settled || settled.every(s => s.status === 'rejected'))
    return { status: 200, body: { asOf, place: town, unavailable: 'search', items: [] } };

  const seen = new Set(), items = [];
  settled.forEach((s, i) => {
    if (s.status !== 'fulfilled') return;
    for (const r of s.value) {
      if (seen.has(r.url) || (jobs[i].filter && !jobs[i].filter(r))) continue;
      seen.add(r.url);
      items.push(shape(r, jobs[i].group, jobs[i].hazard));
    }
  });
  return { status: 200, body: { asOf, place: town, area: { city, county, state }, hazards: hz, ms: Date.now() - t0, items } };
}

module.exports = async (req, res) => {
  let q = req.query;
  if (!q) { try { q = Object.fromEntries(new URL(req.url, 'http://x').searchParams); } catch (e) { q = {}; } }
  let out;
  /* Only the Argus page may call: another site or a bare script can't spend the key's credits through it. */
  if (!G.sameSite(req)) out = { status: 403, body: { error: 'This endpoint only answers the Argus app.' } };
  else {
    try { out = await signals(q, process.env, Date.now(), () => G.spend(req)); }
    catch (e) { out = { status: 500, body: { error: 'Something went wrong. Try again.' } }; }
  }
  res.statusCode = out.status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', out.status === 200 ? 'private, max-age=120' : 'no-store');
  res.end(JSON.stringify(out.body));
};
module.exports.signals = signals;
