/* Argus: What people are saying. Owner: Alec.
   Listens for `argus:place` ({ la, lo, label, scenario }), calls /api/people, renders into #people.
   Fires `argus:people` with the items so the map may draw pins. Touches nothing else on the page.
   Votes and slider values stay in this browser only and expire after 6 hours. */
(function () {
  'use strict';
  /* The server answers within about 11 s (its own 9 s budget plus the place lookup); a cold start adds a few.
     Wait well past that, and try once more, before saying the search couldn't be reached. */
  const KEY = 'argus-people-v1', TTL = 6 * 3600e3, TIMEOUT = 25000, SLOW = 8000;
  const Q = {
    flood: 'How hard is it raining?', fire: 'How thick is the smoke?', wind: 'How strong is the wind?',
    quake: 'How strong was the shaking?', power: 'How widespread is the outage?', road: 'How bad is the traffic?', other: 'How serious is it?'
  };
  const COLOR = { flood: '#3b8cff', fire: '#ff4d4d', wind: '#a78bfa', quake: '#f5a524', power: '#facc15', road: '#f5a524', other: '#93a3b8' };
  /* Replays show times in the event's own time zone. */
  const REPLAYS = { milton: 'America/New_York', airport: 'America/Los_Angeles', ridge: 'America/Los_Angeles' };
  /* samples.json sits next to this script, wherever the page is. */
  const SAMPLES_URL = new URL('samples.json', (document.currentScript && document.currentScript.src) || location.href.replace(/[^/]*$/, 'people/')).href;
  let seq = 0, last = null, items = [], meta = {}, lastPlace = null;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '#';
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const idOf = it => hash((it.url || '') + '|' + (it.text || ''));

  /* ---------- local votes ---------- */
  let MEM = {}; /* used when the browser blocks storage */
  function load() {
    let s;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    s = s || MEM;
    const now = Date.now();
    for (const k in s) if (!s[k] || now - s[k].t > TTL) delete s[k];
    return s;
  }
  function save(id, patch) {
    const s = load();
    s[id] = Object.assign({}, s[id], patch, { t: Date.now() });
    MEM = s; /* if storage fails, votes last for this page only */
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* keep MEM */ }
    return s[id];
  }

  /* ---------- time ---------- */
  function when(iso, replay, win) {
    const t = Date.parse(iso || '');
    if (!isFinite(t)) return win === 'week' ? 'past week, day unknown' : 'time unknown';
    if (replay) return new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: replay, timeZoneName: 'short' });
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    if (m < 48 * 60) return Math.round(m / 60) + ' h ago';
    return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  /* ---------- data ---------- */
  async function getJSON(url) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), TIMEOUT);
    try {
      const r = await fetch(url, { signal: ac.signal, headers: { accept: 'application/json' } });
      if (r.status === 429) return { sample: false, unavailable: 'busy', items: [] };
      if (r.status === 404) { const e = new Error('no API'); e.noApi = true; throw e; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  }
  /* Same sample logic as api/people.js, for static hosting with no API. */
  async function fromSamples(p) {
    const j = await getJSON(SAMPLES_URL), S = j.scenarios, now = Date.now();
    let list;
    if (S[p.scenario] && REPLAYS[p.scenario]) list = S[p.scenario];
    else if (!REPLAYS[p.scenario]) return { asOf: new Date(now).toISOString(), sample: false, unavailable: 'off', items: [] };
    else { const c = S.default[0]; list = S.default.map(i => Object.assign({}, i, { la: p.la + (i.la - c.la), lo: p.lo + (i.lo - c.lo), postedAt: new Date(now - (i.ago || 30) * 60000).toISOString() })); }
    return { asOf: new Date(now).toISOString(), sample: true, items: list };
  }
  /* Static hosting with no API (404) uses the samples. A slow or failed search is tried once more, then
     reported as "couldn't search", never as "switched off" or "nothing happening". */
  async function fetchPeople(p, isCurrent) {
    const qs = new URLSearchParams({ la: (+p.la).toFixed(4), lo: (+p.lo).toFixed(4), label: p.label || '', scenario: p.scenario || '' });
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) { await new Promise(r => setTimeout(r, 1500)); if (!isCurrent()) break; }
      try {
        const j = await getJSON('/api/people?' + qs);
        if (!j || !Array.isArray(j.items)) throw new Error('bad reply');
        if (j.unavailable !== 'search' || attempt) return j;
      } catch (e) {
        if (e.noApi) return fromSamples(p);
      }
    }
    return { sample: false, unavailable: 'search', items: [] };
  }

  /* ---------- render ---------- */
  const root = () => document.getElementById('people');

  function head(sub) {
    return `<div class="pp-hd"><h2 class="pp-h">What people are saying</h2><p>${sub}</p></div>`;
  }
  function card(it, i, replay) {
    const id = idOf(it), mine = load()[id] || {};
    const yes = (+it.yes || 0) + (mine.v === 'y' ? 1 : 0), no = (+it.no || 0) + (mine.v === 'n' ? 1 : 0);
    const kind = Q[it.kind] ? it.kind : 'other';
    const val = mine.s != null ? mine.s : 50;
    const avg = it.level != null && isFinite(it.level) ? `<span class="pp-avg">Others: ${Math.round(it.level)}</span>` : '';
    return `<li class="pp-it" data-i="${i}" data-id="${id}">
      <div class="pp-q"><span class="pp-dot" style="background:${COLOR[kind]}"></span><span>“${esc(it.text)}”</span></div>
      <div class="pp-meta"><a href="${esc(safeUrl(it.url))}" target="_blank" rel="noopener noreferrer">${esc(it.source || 'Web')}</a> · <time>${esc(when(it.postedAt, replay, it.window))}</time>${it.place ? ' · ' + esc(it.place) : ''}</div>
      <div class="pp-yn" role="group" aria-label="Still there?"><span>Still there?</span>
        <button type="button" data-v="y" aria-pressed="${mine.v === 'y'}">Yes · <b>${yes}</b></button>
        <button type="button" data-v="n" aria-pressed="${mine.v === 'n'}">No · <b>${no}</b></button></div>
      <label class="pp-sl"><span>${Q[kind]} <b>${mine.s != null ? val : '–'}</b>${avg}</span>
        <input type="range" min="0" max="100" step="5" value="${val}" aria-label="${Q[kind]} 0 to 100"></label>
    </li>`;
  }
  function render() {
    const el = root(); if (!el) return;
    const replay = REPLAYS[meta.scenario] || '';
    if (meta.loading) { el.innerHTML = head((meta.slow ? 'Still searching public posts and local news for ' : 'Searching public posts and local news for ') + esc(meta.label || 'this place') + '…') + '<ul class="pp-list"><li class="pp-sk"></li><li class="pp-sk"></li></ul>'; return; }
    const src = meta.sample ? 'Sample posts for the demo, not real posts' : 'Public posts and local news found by Tavily';
    const asOf = meta.asOf && !meta.sample ? ' · as of ' + new Date(meta.asOf).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
    const sub = `${src}${asOf}. Not checked by Argus: people can be wrong, and so can official sources. Only an official order means evacuate.`;
    const retry = '<button type="button" class="pp-retry">Try again</button>';
    if (meta.unavailable) {
      const u = meta.unavailable;
      el.innerHTML = head('Public posts and local news found by Tavily.') + `<p class="pp-empty">${u === 'place' ? 'Search a town or address to see what people nearby are saying.'
        : u === 'off' ? 'Live posts aren’t switched on yet. Argus never shows made-up posts for right now; open a past disaster to see how this looks.'
        : u === 'busy' ? 'Too many searches from here just now. Try again in a few minutes.'
        : 'Couldn’t reach the search right now, so this is not a sign that nothing is happening.'}</p>${u === 'search' || u === 'busy' ? retry : ''}`;
      return;
    }
    /* Some searches didn't answer: say the list may be missing posts. */
    const part = meta.partial ? `<p class="pp-empty">Some searches didn’t answer, so this list may be missing posts.</p>${retry}` : '';
    if (!items.length) { el.innerHTML = head(sub) + `<p class="pp-empty">No public posts about hazards near ${esc(meta.label || 'here')} in the last day.</p>` + part; return; }
    el.innerHTML = head(sub) + (meta.sample ? '<span class="pp-tag">Sample</span>' : '') + part + `<ul class="pp-list">${items.map((it, i) => card(it, i, replay)).join('')}</ul>`;
  }

  /* One listener for all items. */
  function onClick(e) {
    if (e.target.closest('.pp-retry')) { last = null; place(lastPlace); return; }
    const b = e.target.closest('.pp-yn button'); if (!b) return;
    const li = b.closest('.pp-it'), id = li.dataset.id, cur = (load()[id] || {}).v;
    save(id, { v: cur === b.dataset.v ? null : b.dataset.v });
    const it = items[+li.dataset.i]; li.outerHTML = card(it, +li.dataset.i, REPLAYS[meta.scenario] || '');
  }
  function onInput(e) {
    const r = e.target.closest('.pp-sl input'); if (!r) return;
    const li = r.closest('.pp-it'); save(li.dataset.id, { s: +r.value });
    li.querySelector('.pp-sl b').textContent = r.value;
  }

  async function place(d) {
    if (!d || !isFinite(d.la) || !isFinite(d.lo)) return;
    /* Ignore a late event for a place the app has already moved on from. */
    const H = window.A && window.A.HERE;
    if (H && (H.la !== d.la || H.lo !== d.lo)) return;
    const key = [(+d.la).toFixed(3), (+d.lo).toFixed(3), d.scenario || ''].join('|');
    if (key === last) return;
    last = key; lastPlace = d;
    const my = ++seq;
    meta = { loading: true, label: d.label, scenario: d.scenario || '' };
    render();
    const slow = setTimeout(() => { if (my === seq && meta.loading) { meta.slow = true; render(); } }, SLOW);
    const j = await fetchPeople(d, () => my === seq).catch(() => ({ items: [], sample: false, unavailable: 'search' }));
    clearTimeout(slow);
    if (my !== seq) return; /* a newer place won */
    items = (j.items || []).slice(0, 10);
    meta = { label: d.label, scenario: d.scenario || '', sample: !!j.sample, asOf: j.asOf, unavailable: j.unavailable || null, partial: !!(j.meta && j.meta.failed) };
    render();
    document.dispatchEvent(new CustomEvent('argus:people', { detail: { items: items, sample: !!j.sample, scenario: meta.scenario } }));
  }

  function init() {
    const el = root(); if (!el || el.dataset.pp) return;
    el.dataset.pp = '1';
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    /* The app may have picked a place before this script loaded. */
    const A = window.A;
    if (A && A.HERE) place({ la: A.HERE.la, lo: A.HERE.lo, label: A.HERE.label, scenario: A.S && A.S.id });
  }
  document.addEventListener('argus:place', e => { init(); place(e.detail); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
