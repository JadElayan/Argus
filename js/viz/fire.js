/* Argus wildfire visuals. Owner: Jad.
   Draws a fire at its real size instead of an icon: the burned area (sized to the reported acres for that day),
   a wedge showing where wind could push it next, and a smoke plume drifting downwind. All of it grows with the timeline.
   Event field used: fire = { ig: [lat, lon] ignition, acres: [per day at noon], to: [degrees the wind blows toward, per day],
   mph: [wind per day], smoke: [degrees smoke drifts toward, per day] (optional, defaults to `to`) }.
   Replay shapes are approximate (an irregular oval sized to the reported acres). Live fires will use NIFC perimeters (PIVOT.md). */
window.A = window.A || {};
(function () {
  const lerp = (arr, t) => { const n = arr.length - 1, i = Math.max(0, Math.min(n, t)), a = Math.floor(i), b = Math.min(n, a + 1); return arr[a] + (arr[b] - arr[a]) * (i - a); };
  const angLerp = (arr, t) => { const n = arr.length - 1, i = Math.max(0, Math.min(n, t)), a = Math.floor(i), b = Math.min(n, a + 1); let d = ((arr[b] - arr[a] + 540) % 360) - 180; return (arr[a] + d * (i - a) + 360) % 360; };
  const compass = d => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
  const ACRE_KM2 = .004047;
  /* Irregular oval: long axis along the spread, ignition near the back edge. */
  function burn(f, t) {
    const ac = lerp(f.acres, t); if (ac < 1) return null;
    const to = angLerp(f.to, t), km2 = ac * ACRE_KM2, b = Math.sqrt(km2 / (2 * Math.PI)), a = 2 * b;
    const c = A.geo.dest(f.ig[0], f.ig[1], a * .6, to), pts = [];
    for (let d = 0; d < 360; d += 8) {
      const th = d * Math.PI / 180, rough = 1 + .14 * Math.sin(3 * th + 1.3) + .09 * Math.sin(7 * th + .4) + .05 * Math.sin(13 * th);
      const x = a * Math.cos(th), y = b * Math.sin(th), r = Math.hypot(x, y) * rough, br = to + Math.atan2(y, x) * 180 / Math.PI;
      pts.push(A.geo.dest(c[0], c[1], r, br));
    }
    return { pts, c, a, b, to, ac, front: A.geo.dest(c[0], c[1], a * .95, to) };
  }
  function wedge(o, mph) {
    const len = Math.max(2.5, mph * .15), w = [o.front];
    for (let d = -28; d <= 28; d += 7) w.push(A.geo.dest(o.front[0], o.front[1], len * (1 - Math.abs(d) / 90), o.to + d));
    return w;
  }
  function plume(o, deg, k) {
    const len = (18 + Math.sqrt(o.ac) * .45) * k, base = Math.max(o.b, 1.5), L = [], R = [];
    for (let s = 0; s <= 1.0001; s += .1) {
      const p = A.geo.dest(o.c[0], o.c[1], len * s, deg + 6 * Math.sin(s * 3)), half = base + len * s * .32;
      L.push(A.geo.dest(p[0], p[1], half, deg - 90)); R.push(A.geo.dest(p[0], p[1], half, deg + 90));
    }
    return L.concat(R.reverse());
  }
  A.fireViz = {
    add(e, layer) {
      const v = e._fv = { g: L.layerGroup().addTo(layer), last: '' };
      v.smoke = [1, .65, .35].map((k, i) => L.polygon([], { stroke: false, fillColor: '#6b7280', fillOpacity: .12 + i * .05, interactive: i === 2 }).addTo(v.g));
      v.smoke[2].bindTooltip('Smoke drifting downwind', { sticky: true });
      v.wedge = L.polygon([], { color: '#ea580c', weight: 1.5, dashArray: '4 4', fillColor: '#f97316', fillOpacity: .28 }).bindTooltip('Where the wind could push the fire next', { sticky: true }).addTo(v.g);
      v.burn = L.polygon([], { color: '#7f1d1d', weight: 2, fillColor: '#b91c1c', fillOpacity: .5 }).bindTooltip('Burned area (approximate shape, sized to reported acres)', { sticky: true }).addTo(v.g);
      v.ig = L.circleMarker(e.fire.ig, { radius: 4, color: '#fff', weight: 2, fillColor: '#7f1d1d', fillOpacity: 1, interactive: false });
      v.lab = L.marker(e.fire.ig, { icon: L.divIcon({ className: 'mk sv', html: '', iconSize: [0, 0] }), interactive: false, zIndexOffset: 500 }).addTo(v.g);
    },
    update(e, T) {
      const v = e._fv, f = e.fire; if (!v) return '';
      const o = burn(f, T);
      if (!o) { v.burn.setLatLngs([]); v.wedge.setLatLngs([]); v.smoke.forEach(s => s.setLatLngs([])); v.g.removeLayer(v.ig); v.lab.setIcon(L.divIcon({ className: 'mk sv', html: '', iconSize: [0, 0] })); v.last = ''; return ''; }
      const mph = lerp(f.mph, T), sd = f.smoke ? angLerp(f.smoke, T) : o.to;
      v.burn.setLatLngs(o.pts); v.wedge.setLatLngs(wedge(o, mph));
      v.smoke.forEach((s, i) => s.setLatLngs(plume(o, sd, [1, .65, .35][i])));
      if (!v.g.hasLayer(v.ig)) v.g.addLayer(v.ig);
      const acres = o.ac >= 1000 ? Math.round(o.ac / 100) * 100 : Math.round(o.ac), txt = acres.toLocaleString('en-US') + ' acres', key = txt;
      v.lab.setLatLng(A.geo.dest(o.c[0], o.c[1], o.b * 1.2 + .5, o.to - 90));
      if (key !== v.last) { v.last = key; v.lab.setIcon(L.divIcon({ className: 'mk sv', html: `<span class="slab fire"><b>${A.esc(e.t)}</b> · ${txt}</span>`, iconSize: [0, 0] })); }
      let near = '';
      if (A.HERE) {
        const d = A.geo.dist(A.HERE.la, A.HERE.lo, o.c[0], o.c[1]) - (o.a + o.b) / 2;
        near = d <= 0 ? ' The fire area reaches your address.' : ` The burned area is about ${Math.max(1, Math.round(d / 1.609))} mi from your address.`;
      }
      return `<b>${A.esc(e.n)}</b>: about ${txt}, wind pushing it ${compass(o.to)} at ${Math.round(mph)} mph. Smoke drifting ${compass(sd)}.${near}`;
    },
    legend: () => '<span><i style="background:#b91c1c"></i>Burned area</span><span><i style="background:#f97316"></i>Could spread next</span><span><i style="background:#9ca3af"></i>Smoke</span>'
  };
})();
