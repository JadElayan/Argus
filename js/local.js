/* Argus "Local news and official updates" panel. Owner: Jad.
   For the live view, asks Alec's /api/signals (Tavily) for cited local news, .gov pages, power and road impacts and
   past events about the hazards that rank highest at the searched address. Every item links to its page.
   Replays don't call it (they have their own dated facts). With no key or no backend, says so plainly; never invents items. */
window.A = window.A || {};
(function () {
  const $ = s => document.querySelector(s), esc = s => A.esc ? A.esc(s) : String(s);
  /* Argus hazard keys -> /api/signals hazard words */
  const MAP = { fire: 'fire', smoke: 'fire', power: 'wind', flood: 'flood', heat: 'heat', winter: 'snow', storm: 'hurricane', severe: 'storm', quake: 'quake' };
  const GROUP = { news: 'Local news', official: 'Official', impacts: 'Power and roads', past: 'Past events here' };
  const ago = iso => { if (!iso) return ''; const m = (Date.now() - Date.parse(iso)) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : m < 60 * 24 * 60 ? Math.round(m / 1440) + ' d ago' : new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }); };
  function box() { return $('#signals'); }
  function hazards(la, lo) {
    let M = null; try { M = A.model(la, lo); } catch (e) { }
    const ks = M ? Object.keys(M).sort((a, b) => M[b].pk - M[a].pk) : ['fire', 'power', 'flood'];
    return [...new Set(ks.map(k => MAP[k]).filter(Boolean))].slice(0, 3);
  }
  function render(j) {
    const el = box(); if (!el) return;
    if (!j || j.unavailable) {
      const why = !j ? 'Couldn’t reach the search service just now.' : j.unavailable === 'off' ? 'Live search isn’t switched on yet.' : j.unavailable === 'place' ? 'Search for a town or address to see local news.' : 'Couldn’t search right now.';
      el.innerHTML = `<p class="sm">${why} Argus never shows made-up news.</p>`; return;
    }
    const items = (j.items || []).slice(0, 8);
    if (!items.length) { el.innerHTML = '<p class="sm">No recent local news or official updates found for these hazards.</p>'; return; }
    el.innerHTML = items.map(i => `<div class="fi sig"><p class="sm"><span class="tag">${esc(GROUP[i.group] || 'News')}</span>${i.publishedAt ? ' · ' + esc(ago(i.publishedAt)) : ''}</p>
      <h3><a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title || i.source)}</a></h3>
      ${i.text ? `<p>${esc(i.text)}</p>` : ''}<p class="sm src"><img src="https://www.google.com/s2/favicons?domain=${esc(i.source)}&sz=32" alt="" width="14" height="14" loading="lazy">${esc(i.source)}</p></div>`).join('')
      + `<p class="sm">Found by Tavily${j.asOf ? ', ' + esc(ago(j.asOf)) : ''}. Check official orders first.</p>`;
  }
  let seq = 0;
  async function load(d) {
    const el = box(); if (!el) return;
    const sec = el.closest('.sigwrap'); if (sec) sec.hidden = d.scenario !== 'week';
    if (d.scenario !== 'week') return;
    const my = ++seq; el.innerHTML = '<p class="sm">Searching local news and official pages…</p>';
    const qs = new URLSearchParams({ la: (+d.la).toFixed(3), lo: (+d.lo).toFixed(3), label: d.label || '', hazards: hazards(d.la, d.lo).join(',') });
    let j = null;
    try { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000); const r = await fetch('/api/signals?' + qs, { signal: ac.signal }); clearTimeout(t); if (r.ok) j = await r.json(); } catch (e) { }
    if (my === seq) render(j);
  }
  document.addEventListener('argus:place', e => load(e.detail || {}));
})();
