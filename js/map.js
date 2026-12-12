/* Argus map: a real basemap (Leaflet + Esri World Topo: terrain, highways, lakes, state lines; more detail as you zoom),
   impact areas shaded red/orange/yellow by severity, exact NWS warning shapes, emblems, timeline. Owner: Frontend track. */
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

  /* Severity bands, outermost first. Overlapping fills get darker toward the centre of an event. */
  const SEV = [['#facc15', 1, 'Low'], ['#f97316', .66, 'Moderate'], ['#ef4444', .4, 'High'], ['#991b1b', .2, 'Severe']];
  const alertCol = ev => /warning|emergency|evacuation/i.test(ev || '') ? '#dc2626' : /watch/i.test(ev || '') ? '#f97316' : '#eab308';

  let GEO, map, LY = {}, shown = false, ORD = [], pending = null;
  A.T = 0; A.playing = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const US_B = [[24.4, -125], [49.5, -66.8]];
  const zoomOf = k => Math.max(4, Math.min(11, 4 + Math.log2(k || 1)));

  A.mapInit = function (geo) {
    GEO = geo;
    map = L.map('map', { zoomControl: false, minZoom: 3, maxZoom: 18, worldCopyJump: false, maxBounds: [[5, -190], [75, -40]], attributionControl: true });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 18, attribution: 'Map: Esri, HERE, Garmin, USGS, NGA, EPA, USDA, NPS'
    }).addTo(map);
    map.attributionControl.setPrefix(false);
    for (const n of ['alert', 'order', 'zone', 'track', 'q', 'mk', 'pin']) LY[n] = L.layerGroup().addTo(map);
    map.setView([39, -97], 4);
    if (document.getElementById('map').clientWidth > 60) { map.fitBounds(US_B); shown = true; }
    map.on('click', e => {
      const la = e.latlng.lat, lo = e.latlng.lng;
      if (!A.inUS(la, lo)) { A.toast('Argus covers the United States only. Tap anywhere inside the US.'); return; }
      A.onPick(la, lo, null, false);
    });
    new ResizeObserver(() => { const el = document.getElementById('map'); if (el.clientWidth > 60 && el.clientHeight > 60) { map.invalidateSize(); if (pending) { map.setView([pending[0], pending[1]], pending[2]); pending = null; } else if (!shown) map.fitBounds(US_B); shown = true; } }).observe(document.getElementById('map'));
    A.drawScenario(); A.drawLive(); A.drawPins();
    requestAnimationFrame(tick);
  };
  const icon = (html, cls, size) => L.divIcon({ className: 'mk ' + (cls || ''), html, iconSize: size || [0, 0] });
  const lab = (t, k) => `<span class="ml" style="color:${C[k]}">${A.esc(t)}</span>`;

  /* ---------- scenario layers ---------- */
  A.drawScenario = function () {
    if (!map) return;
    for (const n of ['zone', 'track', 'mk', 'order']) LY[n].clearLayers();
    ORD = (A.ordersOf ? A.ordersOf() : []);
    for (const o of ORD) o._c = o._c || L.circle(o.c, { radius: o.r * 1000, color: '#7f1d1d', weight: 2, dashArray: '5 4', fillColor: '#dc2626', fillOpacity: .12 }).bindTooltip(A.esc(o.title) + ' (approximate area; check the official map)');
    for (const e of A.S.ev) {
      e._sv = null; e._fv = null;
      if (e.k === 'fire' && e.fire && A.fireViz) { /* real-size fire: burned area, spread wedge, smoke (js/viz/fire.js) */
        A.fireViz.add(e, LY.track);
        e._m = L.marker(e.c, { icon: icon(A.emblem(e.k, 26), 'ev'), keyboard: false, zIndexOffset: 600 }).addTo(LY.mk)
          .on('click', ev => { L.DomEvent.stopPropagation(ev); A.onPick(e.c[0], e.c[1], e.t, true); });
        continue;
      }
      if (e.k === 'storm' && e.tr && A.storm) { /* real-size storm: cone, wind field, motion (js/viz/storm.js) */
        A.storm.add(e, LY.track);
        e._m = L.marker(e.tr[0], { icon: icon(A.emblem(e.k, 30), 'ev'), keyboard: false, zIndexOffset: 600 }).addTo(LY.mk)
          .on('click', ev => { L.DomEvent.stopPropagation(ev); const cc = A.evAt(e, A.T); A.onPick(cc[0], cc[1], e.t, true); });
        continue;
      }
      if (e.tr) {
        L.polyline(e.tr.map(p => [p[0], p[1]]), { color: C[e.k], weight: 2.5, dashArray: '6 6', interactive: false }).addTo(LY.track);
        e.tr.forEach((p, t) => L.marker([p[0], p[1]], { icon: icon(`<i class="tdot" style="border-color:${C[e.k]}"></i><span class="dl">${A.esc(A.dayShort(t))}</span>`, 'td'), interactive: false }).addTo(LY.track));
      }
      if (!e.quiet) e._z = SEV.map(([col, f]) => L.circle([0, 0], { radius: 1, color: col, weight: 0, fillColor: col, fillOpacity: .2, interactive: false }).addTo(LY.zone));
      const big = e.k === 'storm' ? 46 : 32;
      e._m = L.marker(e.c ? [e.c[0], e.c[1]] : [e.tr[0][0], e.tr[0][1]], { icon: icon(`${A.emblem(e.k, big)}${lab(e.t, e.k)}`, 'ev'), keyboard: false }).addTo(LY.mk)
        .on('click', ev => { L.DomEvent.stopPropagation(ev); const cc = A.evAt(e, A.T); A.onPick(cc[0], cc[1], e.t, true); });
    }
    update();
  };
  function update() {
    if (!map) return;
    const T = A.T, a = Math.floor(T) % 7, b = Math.min(6, a + 1), f = T - Math.floor(T);
    const cap = [], lg = new Set();
    for (const e of A.S.ev) {
      if (e._sv) { cap.push(A.storm.update(e, T)); lg.add('storm'); if (e._m) e._m.setLatLng(A.evAt(e, T)); continue; }
      if (e._fv) { const c = A.fireViz.update(e, T); if (c) { cap.push(c); lg.add('fire'); } if (e._m) e._m.setOpacity(c ? 0 : 1); continue; }
      const v = e.p[a] + (e.p[b] - e.p[a]) * f, c = A.evAt(e, T), R = A.evR(e, T) * 1700;
      if (e._z) e._z.forEach((z, i) => { z.setLatLng(c).setRadius(R * SEV[i][1]); z.setStyle({ fillOpacity: v < .08 ? 0 : (.1 + .22 * v) }); });
      if (e._m) { if (e.tr) e._m.setLatLng(c); e._m.setOpacity(.5 + .5 * v); }
    }
    caption(cap.length ? cap.join('<br>') + `<div class="slg">${[...lg].map(k => k === 'storm' ? A.storm.legend() : A.fireViz.legend()).join('')}</div>` : '');
    /* Replay evacuation orders appear when they were issued. */
    let ordersChanged = false;
    for (const o of ORD) {
      const on = T >= o.t && (o.end == null || T < o.end);
      if (on === LY.order.hasLayer(o._c)) continue;
      if (on) LY.order.addLayer(o._c); else LY.order.removeLayer(o._c);
      ordersChanged = true;
    }
    return ordersChanged;
  }
  /* One plain-words line under the map that says what the picture shows. */
  let capEl = null, capHTML = null;
  function caption(html) {
    if (html === capHTML) return; capHTML = html;
    if (!capEl) {
      const C2 = L.Control.extend({ onAdd() { const d = L.DomUtil.create('div', 'mapcap'); L.DomEvent.disableClickPropagation(d); return d; } });
      const c = new C2({ position: 'topleft' }); c.addTo(map); capEl = c.getContainer();
    }
    capEl.innerHTML = html; capEl.style.display = html ? '' : 'none';
  }
  /* ---------- live layers: exact NWS warning shapes, USGS quakes ---------- */
  A.drawLive = function () {
    if (!map) return;
    LY.alert.clearLayers(); LY.q.clearLayers();
    if (A.S.id !== 'week' || !A.live.ok) return;
    for (const a of A.live.alerts || []) {
      if (!a.geometry) continue; const col = alertCol(a.event);
      L.geoJSON(a.geometry, { style: { color: col, weight: 1.5, fillColor: col, fillOpacity: .22 } })
        .bindPopup(`<b>${A.esc(a.event || 'Alert')}</b><br>${A.esc(a.headline || '')}${a.url ? `<br><a href="${A.esc(a.url)}" target="_blank" rel="noopener">Official alert</a>` : ''}`).addTo(LY.alert);
    }
    for (const q of A.live.quakes || []) L.circleMarker([q.la, q.lo], { radius: 3 + (q.mag - 2.5) * 2.4, color: '#a16207', weight: 1, fillColor: '#facc15', fillOpacity: .55 })
      .bindTooltip(`M${q.mag.toFixed(1)} earthquake`).addTo(LY.q);
  };
  /* ---------- pins ---------- */
  A.drawPins = function () {
    if (!map) return;
    LY.pin.clearLayers();
    for (const h of A.HELP || []) L.marker([h.la, h.lo], { icon: icon('<i class="hpin"></i>', 'help'), title: h.name }).addTo(LY.pin);
    if (A.HERE) L.marker([A.HERE.la, A.HERE.lo], { icon: icon('<i class="here"><b></b></i>', 'herepin'), interactive: false, zIndexOffset: 1000 }).addTo(LY.pin);
  };
  /* k: 1 = whole US, larger = closer (kept from the old map's scale). */
  A.fly = function (la, lo, k, now) {
    if (!map) return;
    const z = zoomOf(k), el = map.getContainer();
    if (el.clientWidth < 60 || el.clientHeight < 60) { pending = [la, lo, z]; return; } /* hidden: apply when shown */
    if (now || reduce) map.setView([la, lo], z); else map.flyTo([la, lo], z, { duration: 1.1 });
  };
  /* lat/lon -> page pixels (used by js/sprite.js) */
  A.toScreen = (la, lo) => { if (!map) return null; const p = map.latLngToContainerPoint([la, lo]), r = map.getContainer().getBoundingClientRect(); return [p.x + r.left, p.y + r.top]; };
  A.zoomBy = f => map && (f > 1 ? map.zoomIn() : map.zoomOut());
  A.zoomUS = () => { if (!map) return; const el = map.getContainer(); if (el.clientWidth < 60) { pending = null; shown = false; return; } map.flyToBounds(US_B, { duration: reduce ? 0 : .8 }); };
  A.inUS = (la, lo) => GEO.states.some(s => d3.geoContains(s, [lo, la]));
  A.legend = () => SEV.slice().reverse().map(([c, , n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');

  /* ---------- timeline ---------- */
  let last = 0;
  function tick(ts) {
    const dt = last ? Math.min(100, ts - last) : 0; last = ts;
    if (A.playing) A.setT(A.T + dt / 2200);
    requestAnimationFrame(tick);
  }
  A.setT = (t, notify = true) => {
    const day = Math.floor(A.T);
    A.T = Math.min(6, t);
    if (A.T === 6) A.playing = false;
    const ordersChanged = update();
    const dayChanged = day !== Math.floor(A.T);
    A.drawTL(dayChanged);
    if (notify && (dayChanged || ordersChanged)) A.onTime(dayChanged);
  };
})();
