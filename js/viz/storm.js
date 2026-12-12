/* Argus hurricane visuals. Owner: Jad.
   Draws a storm at its real size instead of an icon: past track (solid) and path ahead (dashed),
   a cone sized like NHC's cone of uncertainty, the wind field as nested shapes per quadrant
   (tropical-storm 39+ mph, 58+ mph, hurricane 74+ mph), the eye coloured by category, and an arrow with direction and speed.
   Everything moves with the timeline (A.T, in days).
   Event fields used (js/scenarios.js, js/demo.js): tr track (one point per day), w max wind per day in knots (optional),
   rad radii per day in nautical miles [[r34 NE,SE,SW,NW],[r50 ...],[r64 ...]] (optional; else derived from r in km).
   Live storms will use the same fields from NHC advisories (api/storms.js, PIVOT.md). */
window.A = window.A || {};
(function () {
  const NM = 1.852, MPH = 1.15078;
  /* Strength colours shared across hazards (PIVOT.md): yellow, orange, red, purple. */
  const BANDS = [['r34', '#facc15', 'Tropical-storm winds, 39+ mph'], ['r50', '#f97316', 'Damaging winds, 58+ mph'], ['r64', '#dc2626', 'Hurricane winds, 74+ mph']];
  /* NHC cone: average track error (nm) by lead time (h), roughly NHC's recent Atlantic values. */
  const CONE = [[0, 0], [12, 26], [24, 39], [36, 53], [48, 66], [60, 79], [72, 92], [96, 130], [120, 180]];
  const coneNm = h => { for (let i = 1; i < CONE.length; i++) if (h <= CONE[i][0]) { const [h0, r0] = CONE[i - 1], [h1, r1] = CONE[i]; return r0 + (r1 - r0) * (h - h0) / (h1 - h0); } return CONE[CONE.length - 1][1]; };

  function cat(kt) {
    if (kt >= 137) return { n: 'Category 5', s: 'Cat 5', col: '#7e22ce' };
    if (kt >= 113) return { n: 'Category 4', s: 'Cat 4', col: '#b91c1c' };
    if (kt >= 96) return { n: 'Category 3', s: 'Cat 3', col: '#dc2626' };
    if (kt >= 83) return { n: 'Category 2', s: 'Cat 2', col: '#ea580c' };
    if (kt >= 64) return { n: 'Category 1', s: 'Cat 1', col: '#f97316' };
    if (kt >= 34) return { n: 'Tropical storm', s: 'Tropical storm', col: '#eab308' };
    return { n: 'Tropical depression', s: 'Depression', col: '#a3a3a3' };
  }
  const lerp = (arr, t) => { const n = arr.length - 1, i = Math.max(0, Math.min(n, t)), a = Math.floor(i), b = Math.min(n, a + 1); return arr[a] + (arr[b] - arr[a]) * (i - a); };
  const windAt = (e, t) => e.w ? lerp(e.w, t) : 35 + 110 * lerp(e.p, t);
  /* Radii (nm) for one band at time t, by quadrant NE, SE, SW, NW. */
  function radiiAt(e, t, band) {
    const kt = windAt(e, t), need = [34, 50, 64][band];
    if (kt < need) return null;
    if (e.rad) {
      const n = e.rad.length - 1, i = Math.max(0, Math.min(n, t)), a = Math.floor(i), b = Math.min(n, a + 1), f = i - a;
      const ra = e.rad[a][band], rb = e.rad[b][band];
      if (!ra && !rb) return null;
      return [0, 1, 2, 3].map(q => (ra ? ra[q] : 0) * (1 - f) + (rb ? rb[q] : 0) * f);
    }
    const r34 = A.evR(e, Math.min(6, t)) / NM * .8, k = [1, .45, .22][band];
    return [1.1, 1, .8, .9].map(m => r34 * k * m);
  }
  /* Smooth outline through quadrant radii (centres at 45, 135, 225, 315 degrees). */
  function field(c, r) {
    const pts = [];
    for (let d = 0; d < 360; d += 6) {
      const q = ((d - 45) / 90 + 4) % 4, a = Math.floor(q), f = q - a, w = (1 - Math.cos(f * Math.PI)) / 2;
      const nm = r[a] * (1 - w) + r[(a + 1) % 4] * w;
      pts.push(A.geo.dest(c[0], c[1], nm * NM, d));
    }
    return pts;
  }
  function cone(e, T) {
    const end = Math.min(e.tr.length - 1, T + 5);
    if (end - T < .25) return null;
    const L = [], R = [], ts = [];
    for (let t = T; t < end; t += .25) ts.push(t); ts.push(end);
    ts.forEach((t, i) => {
      const c = A.evAt(e, t), n = A.evAt(e, Math.min(end, t + .1)), p = A.evAt(e, Math.max(T, t - .1));
      const br = A.geo.bear(p[0], p[1], n[0], n[1]), km = Math.max(8, coneNm((t - T) * 24) * NM);
      L.push(A.geo.dest(c[0], c[1], km, br - 90)); R.push(A.geo.dest(c[0], c[1], km, br + 90));
      if (i === ts.length - 1) for (let d = -60; d <= 60; d += 30) L.push(A.geo.dest(c[0], c[1], km, br + d));
    });
    return L.concat(R.reverse());
  }
  const compass = d => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8];
  function motion(e, T) {
    const t0 = Math.max(0, T - .25), t1 = Math.min(e.tr.length - 1, T + .25);
    if (t1 - t0 < .05) return null;
    const a = A.evAt(e, t0), b = A.evAt(e, t1), km = A.geo.dist(a[0], a[1], b[0], b[1]);
    return { deg: A.geo.bear(a[0], a[1], b[0], b[1]), mph: km / ((t1 - t0) * 24) / 1.609 };
  }

  const ic = html => L.divIcon({ className: 'mk sv', html, iconSize: [0, 0] });
  A.storm = {
    /* Create layers for one storm event into a Leaflet layer group. */
    add(e, layer) {
      const s = e._sv = { g: L.layerGroup().addTo(layer), lastLab: '' };
      s.cone = L.polygon([], { color: '#64748b', weight: 1.5, opacity: .9, fillColor: '#f8fafc', fillOpacity: .45, dashArray: '4 4', interactive: true })
        .bindTooltip('Cone: where the centre of the storm could go. Wind and rain reach far outside it.', { sticky: true }).addTo(s.g);
      s.past = L.polyline([], { color: '#334155', weight: 3, opacity: .85, interactive: false }).addTo(s.g);
      s.ahead = L.polyline([], { color: '#334155', weight: 2.5, opacity: .85, dashArray: '2 7', lineCap: 'round', interactive: false }).addTo(s.g);
      s.bands = BANDS.map(([, col, txt]) => L.polygon([], { color: col, weight: 1.5, fillColor: col, fillOpacity: .22, interactive: true }).bindTooltip(txt, { sticky: true }).addTo(s.g));
      s.arrow = L.polyline([], { color: '#0f172a', weight: 3, interactive: false }).addTo(s.g);
      s.head = L.polyline([], { color: '#0f172a', weight: 3, interactive: false }).addTo(s.g);
      s.day = e.tr.map((p, t) => L.marker(p, { icon: ic(`<i class="tdot"></i><span class="dl">${A.esc(A.dayShort(t))}</span>`), interactive: false }).addTo(s.g));
      s.lab = L.marker(e.tr[0], { icon: ic(''), interactive: false, zIndexOffset: 500 }).addTo(s.g);
      s.mv = L.marker(e.tr[0], { icon: ic(''), interactive: false, zIndexOffset: 400 }).addTo(s.g);
    },
    /* Move everything to timeline time T (days). Returns the caption for the map. */
    update(e, T) {
      const s = e._sv; if (!s) return '';
      const c = A.evAt(e, T), kt = windAt(e, T), k = cat(kt), n = e.tr.length - 1, Tc = Math.min(n, T);
      const past = [], ahead = [c];
      for (let i = 0; i <= n; i++) (i <= T ? past : ahead).push(e.tr[i]);
      past.push(c);
      s.past.setLatLngs(past); s.ahead.setLatLngs(ahead);
      const cn = cone(e, Tc); s.cone.setLatLngs(cn || []);
      BANDS.forEach((b, i) => { const r = radiiAt(e, Tc, i); s.bands[i].setLatLngs(r ? field(c, r) : []); });
      const m = motion(e, Tc);
      if (m && m.mph > 1) {
        const len = Math.max(60, m.mph * 1.609 * 12), tip = A.geo.dest(c[0], c[1], len, m.deg);
        s.arrow.setLatLngs([c, tip]);
        s.head.setLatLngs([A.geo.dest(tip[0], tip[1], len * .3, m.deg + 150), tip, A.geo.dest(tip[0], tip[1], len * .3, m.deg - 150)]);
        s.mv.setLatLng(A.geo.dest(c[0], c[1], len + 25, m.deg));
      } else { s.arrow.setLatLngs([]); s.head.setLatLngs([]); }
      s.lab.setLatLng(c);
      const mph = Math.round(kt * MPH / 5) * 5, mv = m && m.mph > 1 ? `${compass(m.deg)} ${Math.round(m.mph)} mph` : '';
      const key = k.s + mph + mv;
      if (key !== s.lastLab) {
        s.lastLab = key;
        s.lab.setIcon(ic(`<span class="eye" style="background:${k.col}"></span><span class="slab"><b>${A.esc(e.t)}</b> · ${A.esc(k.s)} · ${mph} mph</span>`));
        s.mv.setIcon(ic(mv ? `<span class="smv">Moving ${mv}</span>` : ''));
      }
      let near = '';
      if (A.HERE) {
        const d = A.geo.dist(A.HERE.la, A.HERE.lo, c[0], c[1]), br = A.geo.bear(c[0], c[1], A.HERE.la, A.HERE.lo), q = Math.floor(((br % 360) + 360) % 360 / 90);
        const r34 = radiiAt(e, Tc, 0), edge = r34 ? d - r34[q] * NM : d;
        near = edge <= 0 ? ' Tropical-storm winds are over your address.' : ` Storm winds are about ${Math.round(edge / 1.609)} mi from your address.`;
      }
      return `<b>${A.esc(e.n)}</b>: ${A.esc(k.n)}, ${mph} mph winds${mv ? ', moving ' + mv : ''}.${near}`;
    },
    legend: () => BANDS.map(([, col, txt]) => `<span><i style="background:${col}"></i>${txt}</span>`).join('') + '<span><i class="cn"></i>Cone: where the centre could go</span>'
  };
})();
