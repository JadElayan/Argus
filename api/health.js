/* Argus: are the Tavily and Claude keys set, and do they work?
   GET /api/health  ->  { ready, tavily: { configured, ok, ms, ... }, anthropic: { configured, ok, ms, model, ... } }
   Costs nothing in search credits: Tavily is checked through its free usage endpoint, Claude with a
   1-token reply (a tiny fraction of a cent), which proves the key, the model and that the account has credit.
   Never returns key values. Owner: Alec. */

async function call(url, headers, body, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 6000);
  try {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: ac.signal });
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (!r.ok) {
      const m = j && (j.error && (j.error.message || j.error) || j.detail && (j.detail.error || j.detail) || j.message);
      throw new Error(`HTTP ${r.status}${m ? ': ' + String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 140) : ''}`);
    }
    return j || {};
  } finally { clearTimeout(t); }
}

async function timed(fn) {
  const t0 = Date.now();
  try { return { ok: true, ...(await fn()), ms: Date.now() - t0 }; }
  catch (e) { return { ok: false, error: e.name === 'AbortError' ? 'timed out' : String(e.message || e).slice(0, 160), ms: Date.now() - t0 }; }
}

async function health(env) {
  const model = env.CLAUDE_MODEL || 'claude-haiku-5-5';
  const out = { tavily: { configured: !!env.TAVILY_API_KEY }, anthropic: { configured: !!env.ANTHROPIC_API_KEY, model } };
  await Promise.all([
    env.TAVILY_API_KEY && timed(async () => {
      const j = await call('https://api.tavily.com/usage', { authorization: 'Bearer ' + env.TAVILY_API_KEY });
      const a = j.account || {}, used = a.plan_usage, limit = a.plan_limit;
      return { plan: a.current_plan || null, creditsLeft: typeof used === 'number' && typeof limit === 'number' ? limit - used : null };
    }).then(r => Object.assign(out.tavily, r)),
    env.ANTHROPIC_API_KEY && timed(async () => {
      const j = await call('https://api.anthropic.com/v1/messages', { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        { model, max_tokens: 1, messages: [{ role: 'user', content: 'Say OK.' }] });
      return { answeredBy: j.model || model };
    }).then(r => Object.assign(out.anthropic, r))
  ]);
  out.ready = out.tavily.ok === true && out.anthropic.ok === true;
  return out;
}

module.exports = async (req, res) => {
  let body;
  try { body = await health(process.env); } catch (e) { body = { ready: false, error: 'check failed' }; }
  res.statusCode = 200;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  /* Vercel's edge keeps the answer for a minute, so reloading this page can't run up a bill. */
  res.setHeader('cache-control', 'public, s-maxage=60, max-age=0');
  res.end(JSON.stringify(body));
};
module.exports.health = health;
