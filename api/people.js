/* Argus: What people are saying. Owner: Alec.
   GET /api/people?la=&lo=&label=&scenario=
   Returns { asOf, items: [{ text, source, url, postedAt, kind, la, lo, yes, no, level }] }.
   Live: Tavily finds public posts and local news from the last day for the town and its county; results that
   don't name a hazard and the area are dropped; Claude (if its key is set) pulls out what, where and when.
   Credits: 2 basic searches per lookup, a 3rd only when the first two find little. Results are cached 15 minutes.
   For a replay scenario returns people/samples.json marked sample: true. With no key, returns unavailable: 'off' (never invented posts).
   Nothing is stored or logged: no addresses, no queries, no keys. */

const REPLAYS = new Set(['milton', 'airport', 'ridge']);
const KINDS = new Set(['flood', 'fire', 'wind', 'quake', 'power', 'road', 'other']);
const SOCIAL = ['reddit.com', 'x.com', 'twitter.com', 'instagram.com', 'facebook.com', 'nextdoor.com', 'threads.net'];
/* A result must name a hazard... */
const HAZ = /\b(wild ?fires?|brush ?fires?|fires?|smoke|evacuat\w*|flood\w*|storms?|thunderstorms?|high winds?|winds? (advisory|warning)|santa ana winds?|gusts?|red flag|power (outage|shutoff)s?|power (is )?out|lost power|without power|outages?|psps|roads? closed|closures?|sig ?alert|earthquakes?|quakes?|aftershocks?|tornado\w*|hurricane\w*|tropical storm|heat (wave|advisory|warning)|excessive heat|blizzard|snow ?storm|ice storm|freez\w+|mud ?slides?|debris flows?|landslides?|downed (power )?(lines|trees)|air quality)\b/i;
/* ...and not be a listing, a job or a directory page. */
const JUNK_HOST = /(^|\.)(zillow|redfin|realtor|trulia|apartments|rent|homes|linkedin|indeed|glassdoor|ziprecruiter)\.com$/i;
const JUNK_TITLE = /\b(MLS|for sale|for rent|crime rates|lost pets|free stuff|site ?map|hiring|job openings?|careers?)\b/i;
const CACHE = new Map(), CACHE_MS = 15 * 60 * 1000;
const BUDGET_MS = 9000;

const SAMPLES = require('../people/samples.json');
const samples = () => SAMPLES;

/* Sample items for a scenario. The default set is moved to the requested place and given recent times. */
function sampleItems(scenario, la, lo, now) {
  const S = samples().scenarios;
  if (S[scenario]) return S[scenario].map(i => ({ ...i }));
  const base = S.default, c = base[0];
  return base.map(i => ({
    ...i, ago: undefined,
    la: +(la + (i.la - c.la)).toFixed(4), lo: +(lo + (i.lo - c.lo)).toFixed(4),
    postedAt: new Date(now - (i.ago || 30) * 60000).toISOString()
  }));
}

function sourceName(url) {
  let h = '';
  try { h = new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return 'Web'; }
  if (h.endsWith('reddit.com')) { const m = url.match(/reddit\.com\/r\/([^/?#]+)/i); return m ? 'Reddit r/' + m[1] : 'Reddit'; }
  if (h === 'x.com' || h === 'twitter.com') return 'X';
  if (h.endsWith('instagram.com')) return 'Instagram';
  if (h.endsWith('facebook.com')) return 'Facebook';
  if (h.endsWith('nextdoor.com')) return 'Nextdoor';
  return h;
}

function guessKind(t, u) {
  if (u !== undefined) return kindOf(t) || kindOf(u) || 'other';
  return kindOf(t) || 'other';
}
function kindOf(t) {
  t = (t || '').toLowerCase();
  if (/flood|water|surge|rain/.test(t)) return 'flood';
  if (/fire|smoke|flame|burn|ash/.test(t)) return 'fire';
  if (/quake|shak|tremor/.test(t)) return 'quake';
  if (/power|outage|electric/.test(t)) return 'power';
  if (/road|closed|closure|traffic|highway|bridge|freeway/.test(t)) return 'road';
  if (/wind|gust|tornado|storm/.test(t)) return 'wind';
  return null;
}

const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

async function post(url, headers, body, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), Math.max(500, ms));
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ac.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function get(url, headers, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), Math.max(300, ms));
  try { const r = await fetch(url, { headers, signal: ac.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

/* County and state for a point (OpenStreetMap Nominatim, already used by the app's search). Rounded to about 1 km. */
async function region(la, lo, ms) {
  try {
    const j = await get(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=8&lat=${la.toFixed(2)}&lon=${lo.toFixed(2)}`,
      { 'user-agent': 'Argus disaster-watch app', 'accept-language': 'en' }, ms);
    const a = (j && j.address) || {};
    return { county: a.county || null, state: a.state || null };
  } catch (e) { return { county: null, state: null }; }
}

/* Words a local post may use for the area instead of the town's name. */
function areaWords(town, county, state, la) {
  const w = [town, county].filter(Boolean).map(x => x.toLowerCase());
  if (county === 'Orange County') w.push('oc');
  if (county === 'Los Angeles County') w.push('la county');
  if (/^(california|ca)$/i.test(state || '')) w.push(...(la < 35.8 ? ['socal', 'southern california', 'inland empire'] : ['norcal', 'northern california', 'bay area']));
  return w;
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function relevant(r, words) {
  let host = '';
  try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch (e) { return false; }
  if (JUNK_HOST.test(host) || JUNK_TITLE.test(r.title || '')) return false;
  const hay = `${r.title || ''} ${r.content || ''} ${r.url}`;
  /* A news story must name the hazard in its headline or link ("under fire" deep in an article about an
     airport's name is not a fire). A social post's text is its content, so anywhere counts there. */
  const social = SOCIAL.some(d => host === d || host.endsWith('.' + d));
  if (!HAZ.test(social ? hay : `${r.title || ''} ${r.url.replace(/[_/-]/g, ' ')}`)) return false;
  return words.some(w => new RegExp(`(^|[^a-z])${esc(w)}([^a-z]|$)`, 'i').test(hay.replace(/[_/-]/g, ' ')));
}

const T = require('../lib/tavily');

/* Through the shared helper (timeout + 15-minute cache). Tested live on Dec 12: for social sites,
   topic "news" with a one-day window found the local Facebook and Instagram posts; "general" with
   one day found none. The past-week fallback uses "general". */
function tavily(key, query, domains, ms, opt) {
  const o = opt || {};
  return T.search(key, { query, topic: o.topic || 'news', time_range: o.time_range || 'day', domains, max: 10, ms });
}

/* Claude turns search results into short items. Only URLs from the results are kept. */
async function extract(key, model, label, results, la, lo, ms) {
  const list = results.map((r, i) => `[${i}] ${r.url}\nTitle: ${clip(r.title, 200)}\nPublished: ${r.published_date || 'unknown'}\nText: ${clip(r.content, 700)}`).join('\n\n');
  const prompt = `These are public posts and news found in the last day for ${label}. Pick up to 10 that report a hazard happening now near ${label} (flooding, fire or smoke, wind or storms, earthquake, power outage, road closure). Skip ads, old news, forecasts with nothing observed, and anything not near ${label}.
Return only JSON: {"items":[{"i":<result number>,"text":"<one short line quoting or closely paraphrasing what the post says>","kind":"flood|fire|wind|quake|power|road|other","place":"<street, neighborhood or town>","lat":<number or null>,"lon":<number or null>,"postedAt":"<ISO time or null>"}]}
Give lat and lon only if you know where the place is; otherwise null.

${list}`;
  const j = await post('https://api.anthropic.com/v1/messages',
    { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    { model, max_tokens: 1500, messages: [{ role: 'user', content: prompt }] }, ms);
  const txt = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const m = txt.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('no JSON');
  const out = JSON.parse(m[0]).items || [];
  const seen = new Set();
  return out.map(o => {
    const r = results[o.i];
    if (!r || seen.has(r.url)) return null;
    seen.add(r.url);
    const ok = (v, lim) => typeof v === 'number' && isFinite(v) && Math.abs(v) <= lim;
    const nla = ok(o.lat, 90) ? o.lat : la, nlo = ok(o.lon, 180) ? o.lon : lo;
    const near = Math.abs(nla - la) < 1.5 && Math.abs(nlo - lo) < 1.5;
    const t = Date.parse(o.postedAt || r.published_date || '');
    return {
      text: clip(o.text || r.title, 160), source: sourceName(r.url), url: r.url,
      postedAt: isFinite(t) ? new Date(t).toISOString() : null,
      kind: KINDS.has(o.kind) ? o.kind : guessKind(o.text), place: clip(o.place, 80) || null,
      la: near ? +nla.toFixed(4) : la, lo: near ? +nlo.toFixed(4) : lo, yes: 0, no: 0, level: null
    };
  }).filter(Boolean).slice(0, 10);
}

/* Without Claude: use the search results as they are. */
function direct(results, la, lo) {
  /* Dated items first, newest first: an old undated post must not outrank a newer dated report. */
  const ts = r => { const t = Date.parse(r.published_date || ''); return isFinite(t) ? t : -1; };
  return results.slice().sort((a, b) => ts(b) - ts(a) || (b.score || 0) - (a.score || 0)).slice(0, 10).map(r => {
    const t = Date.parse(r.published_date || '');
    return { text: clip(r.title || r.content, 160), source: sourceName(r.url), url: r.url, postedAt: isFinite(t) ? new Date(t).toISOString() : null,
      kind: guessKind(r.title, r.content), place: null, la, lo, yes: 0, no: 0, level: null };
  });
}

async function people(q, env, now = Date.now()) {
  const la = Number(q.la), lo = Number(q.lo);
  if (q.la === undefined || q.lo === undefined || q.la === '' || q.lo === '' || !isFinite(la) || !isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return { status: 400, body: { error: 'la and lo must be numbers' } };
  const label = clip(String(q.label || '').replace(/[^\p{L}\p{N} ,.'-]/gu, ''), 80).replace(/\s+area$/i, '');
  const scenario = String(q.scenario || '').slice(0, 20);
  const asOf = new Date(now).toISOString();
  const sampleBody = why => ({ asOf, sample: true, why, items: sampleItems(scenario, la, lo, now) });

  if (REPLAYS.has(scenario)) return { status: 200, body: sampleBody('replay') };
  /* Right now never shows invented posts: without a key there is simply nothing to show. */
  if (!env.TAVILY_API_KEY) return { status: 200, body: { asOf, sample: false, unavailable: 'off', items: [] } };
  /* A search needs a town name; the app's generic labels would search the whole web. */
  if (!label || /^(near )?(coordinates|map point)$/i.test(label)) return { status: 200, body: { asOf, sample: false, unavailable: 'place', items: [] } };

  const t0 = Date.now(), left = () => BUDGET_MS - (Date.now() - t0);
  const parts = label.replace(/^near /i, '').split(',').map(x => x.trim());
  const town = parts[0], abbr = parts[1] || '';
  const { county, state: stateName } = await region(la, lo, 1500);
  const state = stateName || abbr;
  const key = [town, county, state].join('|').toLowerCase();
  const hit = CACHE.get(key);
  if (hit && now - hit.at < CACHE_MS) return { status: 200, body: { ...hit.body, cached: true } };

  /* Plain-language queries work far better than OR lists. The county finds posts that never name the town. */
  const place = [town, county].filter(Boolean).join(' ');
  const hz = 'fire, wind, flooding, storm, power outage or road closure';
  const words = areaWords(town, county, state, la);
  const T = env.TAVILY_API_KEY;
  let results = [], failed = false, searches = 0, errors = 0;
  const add = list => { for (const r of list) if (!results.some(x => x.url === r.url)) results.push(r); };
  try {
    const runs = await Promise.allSettled([
      tavily(T, `${place} ${state} ${hz}`, null, 5500),
      tavily(T, `${place} ${hz}`, SOCIAL, 5500)
    ]);
    searches = 2;
    errors = runs.filter(s => s.status === 'rejected').length;
    failed = errors === 2;
    for (const s of runs) if (s.status === 'fulfilled') add(s.value);
    /* Few local hits: look at public posts from the past week too (they often carry no date). */
    if (!failed && results.filter(r => relevant(r, words)).length < 4 && left() > 2500) {
      searches++;
      try { add(await tavily(T, `${place} ${state} wind power outage fire smoke flooding road closed`, SOCIAL, Math.max(1000, left() - 1500), { topic: 'general', time_range: 'week' })); } catch (e) { errors++; }
    }
  } catch (e) { results = []; failed = true; }
  /* A failed search is not evidence that nothing is happening. */
  if (failed) return { status: 200, body: { asOf, sample: false, unavailable: 'search', items: [] } };
  const found = results.length;
  results = results.filter(r => relevant(r, words)).sort((a, b) => (b.score || 0) - (a.score || 0));
  const meta = { searches, failed: errors, found, kept: results.length, area: [town, county, state].filter(Boolean).join(', ') };
  if (!results.length) return { status: 200, body: { asOf, sample: false, items: [], meta } };

  let items = null;
  if (env.ANTHROPIC_API_KEY && left() > 1500) {
    try { items = await extract(env.ANTHROPIC_API_KEY, env.CLAUDE_MODEL || 'claude-haiku-5-5', meta.area, results.slice(0, 16), la, lo, left() - 300); }
    catch (e) { items = null; }
  }
  if (!items) items = direct(results, la, lo);
  const body = { asOf, sample: false, items, meta };
  CACHE.set(key, { at: now, body });
  if (CACHE.size > 200) CACHE.delete(CACHE.keys().next().value);
  return { status: 200, body };
}

module.exports = async (req, res) => {
  let q = req.query;
  if (!q) { try { q = Object.fromEntries(new URL(req.url, 'http://x').searchParams); } catch (e) { q = {}; } }
  let out;
  try { out = await people(q, process.env); }
  catch (e) { out = { status: 500, body: { error: 'Something went wrong. Try again.' } }; }
  res.statusCode = out.status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', out.status === 200 ? 'private, max-age=60' : 'no-store');
  res.end(JSON.stringify(out.body));
};
module.exports.people = people;
module.exports._cache = CACHE;
