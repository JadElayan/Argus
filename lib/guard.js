/* Argus: keeps the paid endpoints (Tavily credits, Claude tokens) from being run up by anyone but the app. Owner: Alec.
   - sameSite(req): only the Argus page itself may call. Browsers mark their own page's requests
     (Sec-Fetch-Site: same-origin, or a Referer on the same host); another website's page cannot fake that.
   - spend(req): a live lookup that will spend money counts against two limits in this function's memory:
     per visitor (IP) and in total per hour. Cached answers cost nothing and don't count.
   These are best-effort: a script can fake headers, and Vercel may run more than one copy of a function.
   The hard caps are the providers' own: the Tavily plan's credit limit and the Anthropic console's spend limit.
   Nothing is stored or logged: IPs live only in memory, as counters, for up to an hour. */

const PER_IP = 40, PER_IP_MS = 10 * 60 * 1000;
const PER_HOUR = 300, HOUR_MS = 60 * 60 * 1000;
const byIp = new Map();
let all = [];

function header(req, name) {
  const h = (req && req.headers) || {};
  const v = typeof h.get === 'function' ? h.get(name) : h[name];
  return Array.isArray(v) ? v[0] : v || '';
}

function sameSite(req) {
  const site = header(req, 'sec-fetch-site');
  if (site) return site === 'same-origin';
  /* Older browsers send no Sec-Fetch-Site; their same-page requests carry the page as Referer. */
  const host = header(req, 'x-forwarded-host') || header(req, 'host');
  const from = header(req, 'origin') || header(req, 'referer');
  try { return !!host && new URL(from).host === host; } catch (e) { return false; }
}

function ipOf(req) {
  return (header(req, 'x-real-ip') || header(req, 'x-forwarded-for').split(',')[0] || '').trim() || 'unknown';
}

/* True if this lookup may spend; false if a limit is reached. */
function spend(req, now = Date.now()) {
  all = all.filter(t => now - t < HOUR_MS);
  if (all.length >= PER_HOUR) return false;
  const ip = ipOf(req);
  const mine = (byIp.get(ip) || []).filter(t => now - t < PER_IP_MS);
  if (mine.length >= PER_IP) { byIp.set(ip, mine); return false; }
  mine.push(now); byIp.set(ip, mine); all.push(now);
  if (byIp.size > 5000) for (const [k, v] of byIp) if (!v.length || now - v[v.length - 1] >= PER_IP_MS) byIp.delete(k);
  return true;
}

function _reset() { byIp.clear(); all = []; }

module.exports = { sameSite, spend, ipOf, PER_IP, PER_HOUR, _reset };
