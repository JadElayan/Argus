/* Argus: one shared Tavily helper. Owner: Alec.
   search(key, opts) -> Tavily results [{ url, title, content, published_date, score }].
   - Per-call timeout (default 4.5 s).
   - In-memory cache for 15 minutes keyed by the full request, so the same demo lookup
     doesn't spend credits twice on a warm function.
   - search_depth "basic" (1 credit) unless asked otherwise.
   Nothing is logged or stored beyond the warm-function cache: no keys, no addresses. */

const API = 'https://api.tavily.com';
const TTL_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 200;
const cache = new Map();

function cached(k) {
  const e = cache.get(k);
  if (!e) return null;
  if (Date.now() - e.t > TTL_MS) { cache.delete(k); return null; }
  return e.v;
}
function remember(k, v) {
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(k, { t: Date.now(), v });
}

async function call(path, key, body, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), Math.max(500, ms || 4500));
  try {
    const r = await fetch(API + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify(body), signal: ac.signal
    });
    if (!r.ok) throw new Error('Tavily HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/* opts: { query, topic: 'news'|'general', time_range: 'day'|'week'|'month'|null, domains, exclude, max, depth, ms } */
async function search(key, opts) {
  const body = {
    query: String(opts.query).slice(0, 380),
    topic: opts.topic || 'general',
    search_depth: opts.depth || 'basic',
    max_results: opts.max || 8
  };
  if (opts.time_range) body.time_range = opts.time_range;
  if (opts.domains && opts.domains.length) body.include_domains = opts.domains;
  if (opts.exclude && opts.exclude.length) body.exclude_domains = opts.exclude;
  const k = 's:' + JSON.stringify(body);
  const hit = cached(k);
  if (hit) return hit;
  const j = await call('/search', key, body, opts.ms);
  const out = (j.results || []).filter(r => r && /^https?:\/\//.test(r.url));
  remember(k, out);
  return out;
}

/* Pull the main text of up to a few pages (1 credit per 5 URLs at basic depth). */
async function extract(key, urls, ms) {
  urls = (urls || []).filter(u => /^https?:\/\//.test(u)).slice(0, 5);
  if (!urls.length) return [];
  const k = 'e:' + urls.join('|');
  const hit = cached(k);
  if (hit) return hit;
  const j = await call('/extract', key, { urls, extract_depth: 'basic' }, ms);
  const out = (j.results || []).map(r => ({ url: r.url, content: r.raw_content || '' }));
  remember(k, out);
  return out;
}

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
}

module.exports = { search, extract, host, _cache: cache };
