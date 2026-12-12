/* Argus "What's coming": the forecast ahead at this address, as a picture. Owner: Jad.
   - A verdict strip: Stay / Prepare / Evacuate for each day.
   - A chart of the chance of each top hazard per day (live: 10 days from Google WeatherNext 2; replays: 7 days).
   - For a storm: wind and rain at the address per day, and how many forecast runs bring hurricane winds here.
   Follows the timeline: the "now" line moves with Play, and in the prediction demo the odds update each day. */
window.A = window.A || {};
(function () {
  const $ = s => document.querySelector(s), esc = s => A.esc(s), pct = p => Math.round(p * 100);
  const LV = { stay: ['Stay', '#16a34a'], prep: ['Prepare', '#d97706'], evac: ['Evacuate', '#dc2626'] };
  const dayLab = t => A.S.kind === 'replay' ? A.dayShort(t) : t === 0 ? 'Today' : new Date(Date.now() + t * 864e5).toLocaleDateString('en-US', { weekday: 'short' });
  const dateLab = t => A.S.kind === 'replay' ? '' : new Date(Date.now() + t * 864e5).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' });

  function series() {
    const H = A.HERE; if (!H) return null;
    const M = A.model(H.la, H.lo), out = [];
    const fc = A.S.id === 'week' && A.fcFor ? A.fc : null, N = fc ? Math.min(10, fc.days.length) : 7;
    for (const h of A.HZ) {
      const r = M[h.k], f = A.fcFor ? A.fcFor(H.la, H.lo, h.k) : null;
      const p = [...Array(N)].map((_, t) => t < 7 ? r.days[t] : f ? f.p[t] : null);
      out.push({ k: h.k, n: h.n, p, pk: Math.max(...p.filter(x => x != null)) });
    }
    out.sort((a, b) => b.pk - a.pk);
    return { M, N, top: out.filter(s => s.pk >= .05).slice(0, 3).concat(out[0] && out[0].pk < .05 ? [out[0]] : []).slice(0, 3), all: out, fc };
  }
  function levels(S, M) {
    const H = A.HERE, ens = A.S.asOf && A.storm ? A.S.ev.find(x => x.ens) : null;
    if (ens) return [...Array(S.N)].map((_, t) => { /* what Argus said on day t, from the runs it had then */
      if (A.orderAt(H.la, H.lo, t + .99)) return 'evac';
      const o = A.storm.asOf(ens, t, H.la, H.lo);
      return Object.values(o).some(a => Math.max(...a.slice(t)) >= .3) ? 'prep' : 'stay';
    });
    return [...Array(S.N)].map((_, t) => {
      const o = A.S.id !== 'week' && A.orderAt(H.la, H.lo, t + .99);
      if (o || (t === 0 && A.S.id === 'week' && A.orderAt(H.la, H.lo, 0))) return 'evac';
      return S.all.some(s => s.p[t] != null && s.p[t] >= .3) ? 'prep' : 'stay';
    });
  }
  function chart(S) {
    const W = 640, Hh = 190, L = 34, R = 10, T = 12, B = 26, N = S.N, x = t => L + (W - L - R) * (t + .5) / N, y = p => T + (Hh - T - B) * (1 - p);
    let g = '';
    for (const v of [0, .3, .7, 1]) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="${v === .3 ? 'cg-th' : 'cg-g'}"/><text x="${L - 6}" y="${y(v) + 4}" class="cg-ax" text-anchor="end">${pct(v)}%</text>`;
    g += `<text x="${W - R}" y="${y(.3) - 5}" class="cg-thl" text-anchor="end">Prepare line (30%)</text>`;
    for (let t = 0; t < N; t++) g += `<text x="${x(t)}" y="${Hh - 8}" class="cg-ax" text-anchor="middle">${esc(dayLab(t))}</text>`;
    if (S.fc && N > 7) g += `<rect x="${x(6.5)}" y="${T}" width="${x(N - .5) - x(6.5)}" height="${Hh - T - B}" class="cg-far"/><text x="${(x(6.5) + x(N - .5)) / 2}" y="${T + 12}" class="cg-ax" text-anchor="middle">days 8 to 10, less certain</text>`;
    for (const s of S.top) {
      const pts = s.p.map((p, t) => p == null ? null : [x(t), y(p)]).filter(Boolean), col = A.COL[s.k];
      g += `<polyline points="${pts.map(q => q.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>`;
      g += pts.map((q, t) => `<circle cx="${q[0]}" cy="${q[1]}" r="3.2" fill="#fff" stroke="${col}" stroke-width="2"><title>${esc(s.n)} ${esc(dayLab(t))}: ${pct(s.p[t])}%</title></circle>`).join('');
    }
    g += `<line id="cg-now" x1="${x(0)}" x2="${x(0)}" y1="${T}" y2="${Hh - B}" class="cg-now"/>`;
    return `<svg viewBox="0 0 ${W} ${Hh}" class="cg" role="img" aria-label="Chance of each hazard per day">${g}</svg>
      <div class="cg-key">${S.top.map(s => `<span><i style="background:${A.COL[s.k]}"></i>${esc(s.n)}, peak ${pct(s.pk)}%</span>`).join('')}</div>`;
  }
  /* Storm extras: wind and rain at the address, and the forecast runs. */
  function stormBox(S) {
    const e = A.S.ev.find(x => x.k === 'storm' && x.tr); if (!e || !A.storm) return '';
    const H = A.HERE, now = Math.max(0, Math.min(6, Math.floor(A.T))), loc = [...Array(7)].map((_, d) => A.storm.local(e, d, H.la, H.lo));
    const R = e.ens ? A.storm.runs(e, now, H.la, H.lo) : null, mw = Math.max(80, ...loc.map(l => l.wind)), mr = Math.max(2, ...loc.map(l => l.rain));
    const cell = (d) => { const l = loc[d], fut = d >= now;
      return `<div class="sb-d${d === now ? ' on' : ''}"><span class="sb-l">${esc(dayLab(d))}</span>
        <i class="sb-w" style="height:${Math.max(2, l.wind / mw * 46)}px;background:${l.wind >= 74 ? '#dc2626' : l.wind >= 39 ? '#f97316' : '#94a3b8'}"></i><b>${l.wind}</b>
        <i class="sb-r" style="height:${Math.max(2, l.rain / mr * 30)}px"></i><b>${l.rain}"</b>
        ${R ? `<span class="sb-n${fut && R.h64[d] >= .3 ? ' hi' : ''}">${fut ? Math.round(R.h64[d] * R.n) + '/' + R.n : '·'}</span>` : ''}</div>`; };
    return `<div class="sb"><div class="sb-h"><span>Wind (mph)</span><span>Rain (in)</span>${R ? '<span>Runs with hurricane winds here</span>' : ''}</div>
      <div class="sb-g">${[...Array(7)].map((_, d) => cell(d)).join('')}</div>
      <p class="sm">${R ? `As of ${esc(dayLab(now))}: ${Math.round(Math.max(...R.h64.slice(now)) * R.n)} of ${R.n} forecast runs bring hurricane winds to this address. Wind and rain are the storm's modeled path, for the demo.` : 'Wind and rain along the storm’s path, modeled from its track and strength.'}</p></div>`;
  }
  let lastDay = -1, key = '';
  function render() {
    const el = $('#coming'); if (!el || !A.HERE) return;
    const S = series(); if (!S) return;
    const lv = levels(S, S.M), now = A.S.id === 'week' ? 0 : Math.max(0, Math.min(S.N - 1, Math.floor(A.T)));
    const src0 = 0, src = S.fc ? `Next ${S.N} days at this address. Wind, fire weather, rain, heat and snow come from Google WeatherNext 2 (64 runs) and ECMWF (51 runs).`
      : A.S.sim ? 'Simulated storm. Each day shows what Argus would have said that day, from the forecast runs it had then.'
      : A.S.kind === 'replay' ? 'Replay: chance per day at this address (modeled), with official orders as they happened.' : 'Next 7 days at this address.';
    el.innerHTML = `<div class="cm"><div class="cm-h"><h2>What’s coming</h2><p class="sm">${esc(src)}</p></div>
      <div class="vs">${lv.map((l, t) => `<div class="vs-d${t === now ? ' on' : ''}" style="--c:${LV[l][1]}"><span>${esc(dayLab(t))}</span><b>${LV[l][0]}</b>${dateLab(t) ? `<em>${dateLab(t)}</em>` : ''}</div>`).join('')}</div>
      ${chart(S)}${stormBox(S)}</div>`;
    moveNow();
  }
  function moveNow() {
    const l = document.getElementById('cg-now'); if (!l) return;
    const S = A.S.id === 'week' ? 0 : Math.min(6.99, A.T), N = A.fc && A.S.id === 'week' ? Math.min(10, A.fc.days.length) : 7, L = 34, W = 640, R = 10;
    const xx = L + (W - L - R) * (S + .5) / N; l.setAttribute('x1', xx); l.setAttribute('x2', xx);
  }
  const r0 = A.rerender; A.rerender = () => { r0 && r0(); render(); };
  const t0 = A.onTime; A.onTime = () => {
    t0 && t0(); moveNow();
    const d = Math.floor(A.T); if (d !== lastDay) { lastDay = d; if (A.S.asOf) A.rerender(); else render(); }
  };
  document.addEventListener('argus:place', () => setTimeout(render, 0));
  A.renderComing = render;
})();
