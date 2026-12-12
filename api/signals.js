/* Argus: what news, officials and local reports say about this place. Owner: Alec.
   GET /api/signals?la=&lo=&label=<town, state>&hazards=wind,fire,flood
   Returns { asOf, place, items: [{ group, hazard, title, text, url, source, publishedAt }] }
     group: news (local news on each hazard), official (.gov / county / city pages),
            impacts (power shutoffs, road closures), past (what happened here before).
   Uses Tavily only: every item is a real page with its URL. Claude is not called here (see the brief).
   Budget: at most 3 hazards + 3 shared searches = 6 basic credits, cached 15 min per town + hazard.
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

  const jobs = hz.map(h => ({ group: 'news', hazard: h,
    run: () => T.search(key, { query: `${town} ${WORDS[h]}`, topic: 'news', time_range: 'week', exclude: NEWS_SKIP, max: 6, ms }) }));
  if (!hz.length) jobs.push({ group: 'news', hazard: null,
    run: () => T.search(key, { query: `${town} ${ANY}`, topic: 'news', time_range: 'week', exclude: NEWS_SKIP, max: 6, ms }) });
  jobs.push({ group: 'official', hazard: null,
    run: () => T.search(key, { query: `${town} emergency alert evacuation shelter ${hz.join(' ')}`.trim(), topic: 'general', time_range: 'month', domains: ['*.gov', '*.us'], max: 6, ms }) });
  jobs.push({ group: 'impacts', hazard: null,
    run: () => T.search(key, { query: `${town} "power outage" OR "public safety power shutoff" OR "road closed" OR "school closed"`, topic: 'news', time_range: 'day', exclude: NEWS_SKIP, max: 6, ms }) });
  jobs.push({ group: 'past', hazard: null,
    run: () => T.search(key, { query: `${town} ${hz[0] ? hz[0] : 'disaster'} damage history past years`, topic: 'general', max: 4, ms }) });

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
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      items.push(shape(r, jobs[i].group, jobs[i].hazard));
    }
  });
  return { status: 200, body: { asOf, place: town, hazards: hz, ms: Date.now() - t0, items } };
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
