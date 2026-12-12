/* Argus map: d3 rendering, hazard emblems, animation, timeline. Owner: Frontend track. */
window.A = window.A || {};
(function () {
  const C = { fire: '#ff6a2b', smoke: '#a99c90', storm: '#a77bff', severe: '#ff4f9a', flood: '#2fb8ff', heat: '#ffb21e', winter: '#9fd3ff', quake: '#e8e15a', power: '#c2c9d6' };
  A.COL = C;
  /* hazard emblems: technical, element-style glyphs in a ticked ring (viewBox -16 -16 32 32) */
  const G = {
    fire: '<path d="M0-9C5-3 7 1 4.5 6 3 9-3 9-4.5 6-7 1-3-2-1.5-5-.5-2 1-1 0-9Z" fill="none" stroke-width="1.7"/><path d="M0 1C2 3 2 6 0 7-2 6-2 3 0 1Z" fill="currentColor" stroke="none"/>',
    smoke: '<path d="M-8-4q2-2.5 4 0t4 0 4 0 4 0M-8 1q2-2.5 4 0t4 0 4 0 4 0M-6 6q2-2.5 4 0t4 0 4 0" fill="none" stroke-width="1.6"/>',
    storm: '<g class="spin"><path d="M0 0C0-5 4-8 9-7M0 0C0 5-4 8-9 7M0 0C5 0 8 4 7 9M0 0C-5 0-8-4-7-9" fill="none" stroke-width="1.8" stroke-linecap="round"/><circle r="2.2" fill="currentColor" stroke="none"/></g>',
    severe: '<path d="M-8-7H8M-6-3H5M-4 1H3M-2 5H1.5M-.5 8.5H.5" fill="none" stroke-width="1.8" stroke-linecap="round"/>',
    flood: '<path d="M-9-1q2.25-3 4.5 0t4.5 0 4.5 0 4.5 0M-9 4q2.25-3 4.5 0t4.5 0 4.5 0 4.5 0" fill="none" stroke-width="1.7"/><path d="M0-9L-2.5-5H2.5Z" fill="currentColor" stroke="none"/>',
    heat: '<g class="spin slow"><circle r="3.6" fill="none" stroke-width="1.7"/><path d="M0-9V-6M0 6V9M-9 0H-6M6 0H9M-6.4-6.4-4.2-4.2M4.2 4.2 6.4 6.4M-6.4 6.4-4.2 4.2M4.2-4.2 6.4-6.4" stroke-width="1.6" stroke-linecap="round"/></g>',
    winter: '<g class="spin slow"><path d="M0-9V9M-7.8-4.5 7.8 4.5M-7.8 4.5 7.8-4.5M-2-7 0-5 2-7M-2 7 0 5 2 7" fill="none" stroke-width="1.5" stroke-linecap="round"/></g>',
    quake: '<path d="M-10 0H-6L-4-6-1 7 1.5-4 3.5 0H10" fill="none" stroke-width="1.7" stroke-linejoin="round"/>',
    power: '<path d="M1.5-9-4.5 1H0L-1.5 9 4.5-1H0Z" fill="none" stroke-width="1.6" stroke-linejoin="round"/>'
  };
  A.emblem = (k, s) => `<svg class="emb" width="${s || 22}" height="${s || 22}" viewBox="-16 -16 32 32" style="color:${C[k]}" aria-hidden="true">${ring(k)}</svg>`;
  function ring(k) { return `<circle r="14.5" fill="#0b1520" stroke="currentColor" stroke-width="1.4"/><circle r="12" fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="1 2.2" opacity=".6"/><g stroke="currentColor">${G[k]}</g>`; }

  const FIPS = { '01': 'AL', '02': 'AK', '04': 'AZ', '05': 'AR', '06': 'CA', '08': 'CO', '09': 'CT', '10': 'DE', '11': 'DC', '12': 'FL', '13': 'GA', '15': 'HI', '16': 'ID', '17': 'IL', '18': 'IN', '19': 'IA', '20': 'KS', '21': 'KY', '22': 'LA', '23': 'ME', '24': 'MD', '25': 'MA', '26': 'MI', '27': 'MN', '28': 'MS', '29': 'MO', '30': 'MT', '31': 'NE', '32': 'NV', '33': 'NH', '34': 'NJ', '35': 'NM', '36': 'NY', '37': 'NC', '38': 'ND', '39': 'OH', '40': 'OK', '41': 'OR', '42': 'PA', '44': 'RI', '45': 'SC', '46': 'SD', '47': 'TN', '48': 'TX', '49': 'UT', '50': 'VT', '51': 'VA', '53': 'WA', '54': 'WV', '55': 'WI', '56': 'WY' };
  const SMALL = new Set(['DC', 'RI', 'DE', 'CT', 'NJ', 'MD', 'MA', 'NH', 'VT']);

  let GEO, US, svg, root, L = {}, proj, proj48, path, path48, W, H, K = 1, zoom;
  A.T = 0; A.playing = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) A.playing = false;

  A.mapInit = function (geo) {
    GEO = geo; US = { type: 'FeatureCollection', features: geo.states };
    svg = d3.select('#map').append('svg');
    const defs = svg.append('defs');
    const og = defs.append('radialGradient').attr('id', 'ocean').attr('cx', '60%').attr('cy', '40%').attr('r', '80%');
    og.append('stop').attr('offset', '0').attr('stop-color', '#10243a'); og.append('stop').attr('offset', '1').attr('stop-color', '#060d16');
    for (const k in C) { const g = defs.append('radialGradient').attr('id', 'z-' + k); g.append('stop').attr('offset', '0').attr('stop-color', C[k]).attr('stop-opacity', .55); g.append('stop').attr('offset', '.55').attr('stop-color', C[k]).attr('stop-opacity', .22); g.append('stop').attr('offset', '1').attr('stop-color', C[k]).attr('stop-opacity', 0); }
    const pt = defs.append('pattern').attr('id', 'hatch').attr('width', 6).attr('height', 6).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)');
    pt.append('rect').attr('width', 6).attr('height', 6).attr('fill', '#0e1823'); pt.append('line').attr('x1', 0).attr('y1', 0).attr('x2', 0).attr('y2', 6).attr('stroke', '#1b2a3a').attr('stroke-width', 2);
    svg.append('rect').attr('width', '100%').attr('height', '100%').attr('fill', 'url(#ocean)');
    root = svg.append('g');
    for (const n of ['grat', 'shelf', 'olab', 'nb', 'st', 'abbr', 'alert', 'zone', 'track', 'q', 'pin', 'mk']) L[n] = root.append('g').attr('class', 'l-' + n);
    zoom = d3.zoom().scaleExtent([1, 16]).on('zoom', e => { root.attr('transform', e.transform); K = e.transform.k; rescale(); });
    svg.call(zoom).on('dblclick.zoom', null);
    svg.on('click', onClick);
    const ro = new ResizeObserver(() => { const el = document.getElementById('map'); if (Math.abs(el.clientWidth - W) > 2 || Math.abs(el.clientHeight - H) > 2) { layout(); if (A.HERE) A.fly(A.HERE.la, A.HERE.lo, 4, true); } });
    ro.observe(document.getElementById('map'));
    layout();
    requestAnimationFrame(tick);
  };
  const panelW = () => 0; /* the map has its own column now; nothing overlaps it */
  function layout() {
    const el = document.getElementById('map'); W = el.clientWidth; H = el.clientHeight;
    if (W < 60 || H < 60) return; /* hidden view: lay out once it is shown */
    proj = d3.geoAlbersUsa().fitExtent([[panelW() + 24, 70], [W - 70, H - 90]], US);
    proj48 = d3.geoAlbers().scale(proj.scale()).translate(proj.translate());
    path = d3.geoPath(proj); path48 = d3.geoPath(proj48);
    for (const n of ['grat', 'shelf', 'olab', 'nb', 'st', 'abbr']) L[n].selectAll('*').remove();
    L.grat.append('path').attr('class', 'grat').attr('d', path48(d3.geoGraticule().step([5, 5]).extent([[-170, 10], [-40, 75]])()));
    const land = [GEO.nation, ...GEO.nb];
    for (const [w, o] of [[70, .035], [42, .05], [24, .07], [11, .1], [4, .16]]) for (const f of land) L.shelf.append('path').attr('d', f === GEO.nation ? path(f) : path48(f)).attr('class', 'shelf').attr('data-w', w).attr('stroke-width', w).attr('stroke-opacity', o);
    for (const [t, ll] of [['Pacific Ocean', [-125.5, 29.5]], ['Atlantic Ocean', [-69, 30]], ['Gulf of Mexico', [-89.5, 25.6]]]) { const p = proj48(ll); if (p) L.olab.append('text').attr('class', 'olab').attr('x', p[0]).attr('y', p[1]).attr('text-anchor', 'middle').text(t); }
    L.nb.selectAll('path').data(GEO.nb).join('path').attr('class', 'nb').attr('d', path48);
    for (const f of GEO.nb) { const c = proj48(f.id === '124' ? [-100, 52.5] : [-100, 23.5]); if (c) L.nb.append('text').attr('class', 'nbl').attr('x', c[0]).attr('y', c[1]).attr('text-anchor', 'middle').text(f.properties.n.toUpperCase() + '  ·  NOT COVERED'); }
    for (const id of ['02', '15']) { const f = GEO.states.find(x => x.id === id); if (!f) continue; const bb = path.bounds(f); L.nb.append('rect').attr('class', 'inset').attr('x', bb[0][0] - 10).attr('y', bb[0][1] - 10).attr('width', bb[1][0] - bb[0][0] + 20).attr('height', bb[1][1] - bb[0][1] + 20).attr('rx', 10); }
    L.st.selectAll('path').data(GEO.states).join('path').attr('class', 'st').attr('d', path).append('title').text(d => d.properties.n);
    for (const f of GEO.states) { const ab = FIPS[f.id]; if (!ab || SMALL.has(ab)) continue; let c = path.centroid(f); if (ab === 'FL') c = proj([-81.6, 28.2]); if (ab === 'MI') c = proj([-84.8, 43.6]); if (ab === 'LA') c = proj([-92.4, 31]); if (c && !isNaN(c[0])) L.abbr.append('text').attr('class', 'abbr').attr('x', c[0]).attr('y', c[1]).attr('text-anchor', 'middle').attr('dy', '.35em').text(ab); }
    svg.call(zoom.transform, d3.zoomIdentity);
    A.drawScenario(); A.drawLive(); A.drawPins();
  }
  const pxy = (la, lo) => proj([lo, la]) || proj48([lo, la]);
  const p48 = (la, lo) => proj48([lo, la]);
  const kmPx = (la, lo, km) => { const a = p48(la, lo), b = A.geo.dest(la, lo, km, 90); const c = p48(b[0], b[1]); return Math.hypot(c[0] - a[0], c[1] - a[1]); };
  function marker(layer, x, y, html, cls) {
    const g = layer.append('g').attr('class', 'mk ' + (cls || '')).attr('data-x', x).attr('data-y', y).attr('transform', `translate(${x},${y}) scale(${1 / K})`);
    g.html(html); return g;
  }
  function rescale() {
    root.selectAll('.mk').attr('transform', function () { return `translate(${this.dataset.x},${this.dataset.y}) scale(${1 / K})`; });
    L.abbr.selectAll('text').style('font-size', 11 / K + 'px');
    L.olab.selectAll('text').style('font-size', 13 / K + 'px');
    L.nb.selectAll('text').style('font-size', 11 / K + 'px');
    L.abbr.style('opacity', K > 6 ? 0 : 1);
    L.shelf.selectAll('path').attr('stroke-width', function () { return this.dataset.w / Math.pow(K, .75); });
  }
  const lab = (t, k, dy) => `<text class="ml" y="${dy || 30}" text-anchor="middle" fill="${C[k]}">${A.esc(t)}</text>`;

  /* ---------- scenario layers ---------- */
  A.drawScenario = function () {
    if (!proj) return;
    L.zone.selectAll('*').remove(); L.track.selectAll('*').remove(); L.mk.selectAll('*').remove();
    const S = A.S;
    for (const e of S.ev) {
      e._z = L.zone.append('circle').attr('fill', `url(#z-${e.k})`);
      if (e.tr) {
        e.tr.forEach((p, t) => { const q = p48(p[0], p[1]); L.track.append('circle').attr('class', 'cone').attr('cx', q[0]).attr('cy', q[1]).attr('r', kmPx(p[0], p[1], e.r[t] * .55)).attr('fill', C[e.k]); });
        L.track.append('path').attr('class', 'trk').attr('stroke', C[e.k]).attr('d', d3.line().curve(d3.curveCatmullRom)(e.tr.map(p => p48(p[0], p[1]))));
        e.tr.forEach((p, t) => { const q = p48(p[0], p[1]); marker(L.mk, q[0], q[1], `<circle r="3.5" fill="${C[e.k]}" stroke="#0b1520" stroke-width="1.5"/><text class="dl" x="8" y="4" fill="${C[e.k]}">${A.dayShort(t)}</text>`); });
      }
      for (const m of e.m || []) { const q = p48(m[0], m[1]); marker(L.mk, q[0], q[1], `<path d="M-4-4 4 4M-4 4 4-4" stroke="${C[e.k]}" stroke-width="2"/><text class="dl" x="8" y="4" fill="${C[e.k]}">${A.esc(m[2])}</text>`); }
      if (e.quiet) { const lp = A.geo.dest(e.c[0], e.c[1], e.r * .9, 200), q = p48(lp[0], lp[1]); e._m = marker(L.mk, q[0], q[1], lab(e.t, e.k, 0), 'ev'); continue; }
      const c = A.evAt(e, A.T), q = p48(c[0], c[1]);
      const big = e.k === 'storm' ? 54 : 34;
      const rip = e.k === 'quake' ? `<circle class="rip" r="14" fill="none" stroke="${C.quake}"/><circle class="rip d2" r="14" fill="none" stroke="${C.quake}"/><circle class="rip d3" r="14" fill="none" stroke="${C.quake}"/>` : '';
      const anim = { fire: 'flk', flood: 'bob', smoke: 'drift', severe: 'wob' }[e.k] || '';
      e._m = marker(L.mk, q[0], q[1], `${rip}<g class="${anim}"><g transform="scale(${big / 32})">${ring(e.k)}</g></g>${lab(e.t, e.k, big / 2 + 15)}`, 'ev');
      e._m.style('cursor', 'pointer').on('click', ev => { ev.stopPropagation(); const cc = A.evAt(e, A.T); A.onPick(cc[0], cc[1], e.t, true); });
    }
    update();
    rescale();
  };
  function update() {
    if (!proj) return;
    const T = A.T, a = Math.floor(T) % 7, b = Math.min(6, a + 1), f = T - Math.floor(T);
    for (const e of A.S.ev) {
      if (!e._z) continue;
      const v = e.p[a] + (e.p[b] - e.p[a]) * f, c = A.evAt(e, T), q = p48(c[0], c[1]);
      e._z.attr('cx', q[0]).attr('cy', q[1]).attr('r', kmPx(c[0], c[1], A.evR(e, T) * 1.7)).attr('opacity', .12 + .88 * v);
      if (e.tr) { e._m.attr('data-x', q[0]).attr('data-y', q[1]).attr('transform', `translate(${q[0]},${q[1]}) scale(${1 / K})`); }
      e._m.style('opacity', .45 + .55 * v);
    }
  }
  /* ---------- live layers ---------- */
  A.drawLive = function () {
    if (!proj) return;
    L.alert.selectAll('*').remove(); L.q.selectAll('*').remove();
    if (A.S.id !== 'week' || !A.live.ok) return;
    for (const a of A.live.alerts || []) { if (!a.geometry) continue; const k = A.alertHz(a.event); if (!k) continue; L.alert.append('path').attr('class', 'al').attr('d', path(a.geometry)).attr('fill', C[k]).attr('stroke', C[k]).append('title').text(a.event + ': ' + (a.area || '')); }
    for (const q of A.live.quakes || []) { const p = pxy(q.la, q.lo); if (!p) continue; const r = 2 + (q.mag - 2.5) * 2.2, recent = Date.now() - q.time < 864e5;
      marker(L.q, p[0], p[1], `${recent ? `<circle class="rip" r="${r}" fill="none" stroke="${C.quake}"/>` : ''}<circle r="${r}" fill="${C.quake}" fill-opacity=".35" stroke="${C.quake}" stroke-width="1"><title>M${q.mag.toFixed(1)} ${A.esc(q.place)}</title></circle>`); }
    rescale();
  };
  /* ---------- pins ---------- */
  A.drawPins = function () {
    if (!proj) return;
    L.pin.selectAll('*').remove();
    for (const h of A.HELP || []) { const p = pxy(h.la, h.lo); if (p) marker(L.pin, p[0], p[1], `<rect x="-6" y="-6" width="12" height="12" rx="3" fill="#2bd49a" stroke="#0b1520" stroke-width="2"/><path d="M-3 0H3M0-3V3" stroke="#0b1520" stroke-width="2"/>`); }
    if (A.HERE) { const p = pxy(A.HERE.la, A.HERE.lo); if (p) marker(L.pin, p[0], p[1], `<circle class="rip slow" r="9" fill="none" stroke="#5b8cff"/><circle r="8" fill="#5b8cff" stroke="#fff" stroke-width="3"/>`); }
    rescale();
  };
  A.fly = function (la, lo, k, now) {
    if (!proj || W < 60 || H < 60) return; const p = pxy(la, lo); if (!p) return;
    const cx = (panelW() + W) / 2, t = d3.zoomIdentity.translate(cx - k * p[0], H / 2 - k * p[1]).scale(k);
    svg.transition().duration(now || reduce ? 0 : 1100).call(zoom.transform, t);
  };
  /* lat/lon -> page pixels (used by js/sprite.js) */
  A.toScreen = (la, lo) => { if (!proj || !svg) return null; const p = proj([lo, la]); if (!p) return null; const q = d3.zoomTransform(svg.node()).apply(p), b = svg.node().getBoundingClientRect(); return [q[0] + b.left, q[1] + b.top]; };
  A.zoomBy = f => svg.transition().call(zoom.scaleBy, f);
  A.zoomUS = () => svg.transition().duration(reduce ? 0 : 800).call(zoom.transform, d3.zoomIdentity);
  function onClick(e) {
    if (e.defaultPrevented) return;
    const p = d3.zoomTransform(svg.node()).invert(d3.pointer(e, svg.node())), ll = proj.invert(p);
    if (!ll || !GEO.states.some(s => d3.geoContains(s, ll))) { A.toast('Argus covers the United States only. Tap anywhere inside the US.'); return; }
    A.onPick(ll[1], ll[0], null, false);
  }
  A.inUS = (la, lo) => GEO.states.some(s => d3.geoContains(s, [lo, la]));

  /* ---------- timeline ---------- */
  let last = 0, lastDay = -1;
  function tick(ts) {
    const dt = last ? Math.min(100, ts - last) : 0; last = ts;
    if (A.playing) { A.T = (A.T + dt / 2200) % 7; update(); A.drawTL(); }
    const d = Math.floor(A.T); if (d !== lastDay) { lastDay = d; A.onDay && A.onDay(d); }
    requestAnimationFrame(tick);
  }
  A.setT = t => { A.T = t; update(); A.drawTL(); };
})();
