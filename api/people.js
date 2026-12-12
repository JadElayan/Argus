/* Argus: What people are saying. Owner: Alec.
   GET /api/people?la=&lo=&label=&scenario=
   Returns { asOf, items: [{ text, source, url, postedAt, kind, la, lo, yes, no, level }] }.
   Live: Tavily finds public posts and local news from the last day, Claude pulls out what, where and when.
   For a replay scenario returns people/samples.json marked sample: true. With no key, returns unavailable: 'off' (never invented posts).
   Nothing is stored or logged: no addresses, no queries, no keys. */

const REPLAYS = new Set(['milton', 'airport', 'ridge']);
const KINDS = new Set(['flood', 'fire', 'wind', 'quake', 'power', 'road', 'other']);
const SOCIAL = ['reddit.com', 'x.com', 'twitter.com', 'instagram.com'];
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
  return h;
}

function guessKind(t) {
  t = (t || '').toLowerCase();
  if (/flood|water|surge|rain/.test(t)) return 'flood';
  if (/fire|smoke|flame|burn|ash/.test(t)) return 'fire';
  if (/quake|shak|tremor/.test(t)) return 'quake';
  if (/power|outage|electric/.test(t)) return 'power';
  if (/road|closed|closure|traffic|highway|bridge|freeway/.test(t)) return 'road';
  if (/wind|gust|tornado|storm/.test(t)) return 'wind';
  return 'other';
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

async function tavily(key, query, domains, ms) {
  const body = { query, topic: 'news', time_range: 'day', search_depth: 'basic', max_results: 10 };
  if (domains) body.include_domains = domains;
  const j = await post('https://api.tavily.com/search', { authorization: 'Bearer ' + key }, body, ms);
  return (j.results || []).filter(r => r && /^https?:\/\//.test(r.url));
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
  return results.slice(0, 10).map(r => {
    const t = Date.parse(r.published_date || '');
    return { text: clip(r.title || r.content, 160), source: sourceName(r.url), url: r.url, postedAt: isFinite(t) ? new Date(t).toISOString() : null,
      kind: guessKind((r.title || '') + ' ' + (r.content || '')), place: null, la, lo, yes: 0, no: 0, level: null };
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
  const town = label.replace(/^near /i, '');
  const words = 'flooding OR fire OR smoke OR "power outage" OR "road closed" OR storm OR earthquake';
  let results = [], failed = false;
  try {
    const [soc, news] = await Promise.allSettled([
      tavily(env.TAVILY_API_KEY, `${town} ${words}`, SOCIAL, 4500),
      tavily(env.TAVILY_API_KEY, `${town} local news ${words}`, null, 4500)
    ]);
    failed = soc.status === 'rejected' && news.status === 'rejected';
    const seen = new Set();
    for (const s of [soc, news]) if (s.status === 'fulfilled') for (const r of s.value) if (!seen.has(r.url)) { seen.add(r.url); results.push(r); }
  } catch (e) { results = []; failed = true; }
  /* A failed search is not evidence that nothing is happening. */
  if (failed) return { status: 200, body: { asOf, sample: false, unavailable: 'search', items: [] } };
  if (!results.length) return { status: 200, body: { asOf, sample: false, items: [] } };

  let items = null;
  if (env.ANTHROPIC_API_KEY && left() > 1500) {
    try { items = await extract(env.ANTHROPIC_API_KEY, env.CLAUDE_MODEL || 'claude-haiku-5-5', town, results.slice(0, 16), la, lo, left() - 300); }
    catch (e) { items = null; }
  }
  if (!items) items = direct(results, la, lo);
  return { status: 200, body: { asOf, sample: false, items } };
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
