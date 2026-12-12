/* Argus risk model. Owner: Data track.
   model(lat, lon) -> per hazard: days[7] probabilities, pk peak, pd peak day, b baseline, ev driving event, i intensity. */
window.A = window.A || {};
(function () {
  const R = 6371, rad = Math.PI / 180;
  const dist = (a, b, c, d) => { const x = Math.sin((c - a) * rad / 2) ** 2 + Math.cos(a * rad) * Math.cos(c * rad) * Math.sin((d - b) * rad / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  const bear = (a, b, c, d) => { const y = Math.sin((d - b) * rad) * Math.cos(c * rad), x = Math.cos(a * rad) * Math.sin(c * rad) - Math.sin(a * rad) * Math.cos(c * rad) * Math.cos((d - b) * rad); return (Math.atan2(y, x) / rad + 360) % 360; };
  const dest = (a, b, km, br) => { const d = km / R, t = br * rad, p = a * rad, l = b * rad; const p2 = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(t)); return [p2 / rad, (l + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(p2))) / rad]; };
  A.geo = { dist, bear, dest };

  A.HZ = [
    { k: 'fire', n: 'Wildfire', evac: 1 },
    { k: 'smoke', n: 'Smoke & air quality' },
    { k: 'storm', n: 'Hurricane & tropical storm', evac: 1 },
    { k: 'severe', n: 'Severe storms & tornadoes' },
    { k: 'flood', n: 'Flooding', evac: 1 },
    { k: 'heat', n: 'Extreme heat' },
    { k: 'winter', n: 'Winter storm & cold' },
    { k: 'quake', n: 'Earthquake shaking' },
    { k: 'power', n: 'Power outage' }];
  A.HN = Object.fromEntries(A.HZ.map(h => [h.k, h]));

  const COAST = [[26, -97.2], [27.8, -97.1], [29.3, -94.8], [29.7, -93.3], [29.2, -90.5], [30.3, -88.5], [30.4, -86.5], [29.7, -84.5], [27.9, -82.8], [26.1, -81.8], [25.2, -80.4], [26.7, -80], [28.5, -80.6], [30.3, -81.4], [32, -80.8], [33.7, -78.9], [34.7, -76.7], [35.6, -75.5], [36.9, -76], [38.3, -75.1], [39.4, -74.4], [40.6, -73.9], [41.3, -71.8], [41.7, -70], [43.6, -70.2]];
  const QZ = [[37, -121, 380, .03], [34.2, -117.5, 260, .035], [40.5, -124, 200, .025], [47, -122.5, 300, .015], [61.5, -149, 600, .04], [19.5, -155.4, 200, .03], [36.5, -89.6, 220, .008], [40.7, -111.9, 150, .01], [37.5, -115, 300, .008], [33, -80, 120, .004]];
  function base(k, la, lo, m) {
    const west = lo < -104, sw = la < 37 && lo < -104, sum = m >= 5 && m <= 8, win = m >= 11 || m <= 2;
    switch (k) {
      case 'fire': return (west ? .05 : .012) * (m >= 6 && m <= 10 ? 1 : .45) + (la < 35.5 && lo < -115 && (m >= 9 || m <= 0) ? .04 : 0);
      case 'smoke': return base('fire', la, lo, m) * .7 + .01;
      case 'storm': { const cd = Math.min(...COAST.map(c => dist(la, lo, c[0], c[1]))); return (m >= 5 && m <= 10 ? 1 : .08) * .06 * Math.exp(-((cd / 220) ** 2)); }
      case 'severe': return lo > -104 && lo < -82 && la < 45 ? .025 + (m >= 2 && m <= 5 ? .05 : 0) : .008;
      case 'flood': return .02 + (la < 34 && lo > -98 ? .02 : 0);
      case 'heat': return (sw ? .13 : la < 36 ? .06 : .02) * (sum ? 1 : .04);
      case 'winter': return la > 51 ? (win ? .16 : .02) : la > 40 ? (win ? .09 : .004) : la > 35 && win ? .03 : .002;
      case 'quake': { let q = .002; for (const z of QZ) q = Math.max(q, z[3] * Math.exp(-((dist(la, lo, z[0], z[1]) / z[2]) ** 2))); return q; }
      case 'power': return .015;
    }
  }
  A.base = base;
  const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  A.hash = hash;
  A.evAt = (e, t) => {
    if (!e.tr) return e.c;
    const i = Math.max(0, Math.min(e.tr.length - 1, t)), a = Math.floor(i), b = Math.min(e.tr.length - 1, a + 1), f = i - a;
    return [e.tr[a][0] + (e.tr[b][0] - e.tr[a][0]) * f, e.tr[a][1] + (e.tr[b][1] - e.tr[a][1]) * f];
  };
  A.evR = (e, t) => { if (!Array.isArray(e.r)) return e.r; const a = Math.floor(t), b = Math.min(6, a + 1); return e.r[a] + (e.r[b] - e.r[a]) * (t - a); };
  function gain(e, la, lo, t) {
    let g = 0;
    for (const s of e.tr ? [0, .33, .67] : [0]) { const c = A.evAt(e, t + s); g = Math.max(g, Math.exp(-((dist(la, lo, c[0], c[1]) / A.evR(e, Math.min(6, t + s))) ** 2))); }
    return g;
  }
  A.gain = gain;

  /* live alert words -> hazard */
  A.alertHz = ev => {
    const s = (ev || '').toLowerCase();
    if (/red flag|fire/.test(s)) return 'fire';
    if (/smoke|air quality|dust/.test(s)) return 'smoke';
    if (/hurricane|tropical|storm surge/.test(s)) return 'storm';
    if (/tornado|thunderstorm/.test(s)) return 'severe';
    if (/flood|surf|coastal|rip|tsunami/.test(s)) return 'flood';
    if (/heat/.test(s)) return 'heat';
    if (/winter|snow|ice|freeze|frost|cold|chill|blizzard/.test(s)) return 'winter';
    if (/wind/.test(s)) return 'power';
    return null;
  };
  const active = a => !a.ends || Date.parse(a.ends) > Date.now();
  const priority = a => !a ? 0 : /warning/i.test(a.event) ? 3 : /watch/i.test(a.event) ? 2 : /advisory/i.test(a.event) ? 1 : 0;

  A.activeAlerts = () => A.S.id === 'week' ? (A.live.point || []).filter(active).sort((a, b) => priority(b) - priority(a)) : [];

  A.model = function (la, lo) {
    const S = A.S, out = {};
    const alerts = {};
    for (const a of A.activeAlerts()) {
      const k = A.alertHz(a.event);
      if (k) alerts[k] ??= a;
    }
    for (const h of A.HZ) {
      const b = base(h.k, la, lo, S.m), live = alerts[h.k] || null;
      const fc = A.fcFor ? A.fcFor(la, lo, h.k) : null;
      if (fc) {
        const days = fc.p.slice(0, 7), pk = Math.max(...days), pd = days.indexOf(pk); /* the 10-day view is in js/coming.js */
        out[h.k] = { days, pk, pd, b, ev: null, i: pk, live, fc };
        continue;
      }
      const days = []; let top = null, topc = 0;
      for (let t = 0; t < 7; t++) {
        let q = 1;
        for (const e of S.ev) { const w = e.hz[h.k]; if (!w) continue; const c = w * e.p[t] * gain(e, la, lo, t); q *= 1 - c; if (c > topc) { topc = c; top = e; } }
        const j = (hash(la + t, lo + h.k.length) - .5) * .02;
        days.push(Math.max(.005, Math.min(.97, 1 - (1 - b) * q + j)));
      }
      /* Prediction demo: odds come only from what the forecast runs showed on that day (no hindsight). */
      const ens = S.asOf && A.storm ? S.ev.find(x => x.ens) : null;
      if (ens && ['storm', 'power', 'flood', 'severe'].includes(h.k)) {
        const now = Math.floor(A.T || 0), R = A.storm.asOf(ens, now, la, lo);
        for (let t = 0; t < 7; t++) days[t] = (t < now ? A.storm.asOf(ens, t, la, lo) : R)[h.k][t];
        topc = Math.max(...days); top = ens;
      }
      if (h.k === 'quake' && S.id === 'week' && A.live && A.live.quakes) {
        const near = A.live.quakes.filter(q => dist(la, lo, q.la, q.lo) < 100);
        const big = near.filter(q => q.mag >= 4 && Date.now() - q.time < 3 * 864e5).length;
        if (big) for (let t = 0; t < 7; t++) days[t] = Math.max(days[t], .12 / (1 + t));
      }
      const pk = Math.max(...days), pd = days.indexOf(pk);
      out[h.k] = { days, pk, pd, b, ev: topc > .04 ? top : null, i: topc, live, fc };
    }
    return out;
  };

  /* Official orders. Evacuate shows ONLY when an official order covers the address:
     a county order in the replay data, or a live NWS "Evacuation Immediate" alert at the point.
     Our own model scores cap at Prepare. */
  /* Normalize replay orders: t (Date) -> day index from d0; s/area/l -> by/title/url. */
  const fmtWhen = d => d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function ordersOf(S) {
    if (!S.orders) return [];
    if (!S._orders) S._orders = S.orders.map(o => ({ t: o.t instanceof Date ? (o.t - S.d0) / 864e5 : o.t, when: o.when || (o.t instanceof Date ? fmtWhen(o.t) : ''), by: o.by || o.s, title: o.title || ('Evacuation order: ' + o.area), url: o.url || (o.l && o.l.u), c: o.c, r: o.r, end: o.end, hz: o.hz || (A.SC && A.SC.length && S.ev[0] && S.ev[0].k) }));
    return S._orders;
  }
  A.ordersOf = () => ordersOf(A.S);
  A.orderAt = function (la, lo, t) {
    const S = A.S;
    if (S.id === 'week') {
      const a = A.activeAlerts().find(x => /evacuation immediate/i.test(x.event));
      return a ? { by: a.sender || 'National Weather Service', title: a.headline || a.event, when: a.sent ? new Date(a.sent).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Now', url: a.url, hz: A.alertHz(a.event) || 'fire', live: true } : null;
    }
    let best = null;
    for (const o of ordersOf(S)) if (t >= o.t && (o.end == null || t < o.end) && dist(la, lo, o.c[0], o.c[1]) <= o.r && (!best || o.t > best.t)) best = o;
    return best;
  };
  A.nextOrder = function (la, lo, t) {
    return ordersOf(A.S).filter(o => o.t > t && dist(la, lo, o.c[0], o.c[1]) <= o.r).sort((a, b) => a.t - b.t)[0] || null;
  };

  /* Stay / Prepare / Evacuate. Model scores alone never go past Prepare. */
  A.level = (M, la, lo, t) => {
    const H = A.HERE || {}, o = A.orderAt(la == null ? H.la : la, lo == null ? H.lo : lo, t == null ? (A.T || 0) : t);
    if (o) return { lv: 'evac', h: o.hz, order: o, alert: null };
    const day = Math.floor(t ?? A.T);
    const alert = A.activeAlerts().find(a => priority(a) > 0);
    if (alert) return { lv: 'prep', h: A.alertHz(alert.event), order: null, alert };
    let peak = null, highest = 0;
    for (const { k } of A.HZ) {
      const r = M[k];
      if (A.S.id === 'week' && !r.fc) continue;
      const score = A.S.asOf ? Math.max(...r.days.slice(day)) : A.S.kind === 'replay' ? r.days[day] : r.pk; /* prediction demo: what's ahead from today */
      if (score >= .3 && score > highest) { peak = k; highest = score; }
    }
    return { lv: peak ? 'prep' : 'stay', h: peak, order: null, alert: null };
  };

  A.SRC = {
    alerts: ['NWS active alerts', 'https://www.weather.gov/alerts'],
    usgs: ['USGS earthquake catalog', 'https://earthquake.usgs.gov/earthquakes/map/']
  };
  A.receipts = function (k, r, la, lo) {
    const out = [], f = r.fc;
    if (r.live && active(r.live)) out.push({ lab: 'Active NWS alert', val: r.live.event, src: 'alerts', url: r.live.url });
    if (f) {
      const runs = x => ({ lab: x.model + ' ' + x.label + ', ' + A.dayShort(x.pd), val: x.n + ' of ' + x.of, src: x.src });
      out.push(runs(f));
      const value = n => (f.unit.includes(' in') ? n.toFixed(1) : Math.round(n)) + f.unit;
      out.push({ lab: 'Median, ' + A.dayShort(f.pd), val: value(f.med), src: f.src });
      out.push({ lab: (k === 'fire' ? '10th' : '90th') + ' percentile, ' + A.dayShort(f.pd), val: value(f.hi), src: f.src });
      if (f.extra?.gust && f.extra.gust.src !== f.src) out.push(runs(f.extra.gust));
    }
    if (k === 'quake' && A.S.id === 'week' && A.live?.quakes) {
      const near = A.live.quakes.filter(q => dist(la, lo, q.la, q.lo) < 100);
      out.push({ lab: 'Quakes M2.5+ within 100 km, past week', val: near.length, src: 'usgs' });
      if (near.length) out.push({ lab: 'Largest nearby quake', val: 'M' + Math.max(...near.map(q => q.mag)).toFixed(1), src: 'usgs' });
    }
    return out;
  };

  /* why this score, with links to read more */
  const MORE = {
    fire: [['NWS fire weather', 'https://www.weather.gov/fire/'], ['National Interagency Fire Center', 'https://www.nifc.gov']],
    smoke: [['AirNow fire and smoke map', 'https://fire.airnow.gov'], ['EPA AirNow', 'https://www.airnow.gov']],
    storm: [['National Hurricane Center outlooks', 'https://www.nhc.noaa.gov'], ['Hurricane climatology', 'https://www.nhc.noaa.gov/climo/']],
    severe: [['SPC convective outlooks', 'https://www.spc.noaa.gov/products/outlook/'], ['Storm Prediction Center', 'https://www.spc.noaa.gov']],
    flood: [['River forecasts (NWPS)', 'https://water.noaa.gov'], ['Excessive rainfall outlook', 'https://www.wpc.ncep.noaa.gov/qpf/excessive_rainfall_outlook_ero.php']],
    heat: [['NWS HeatRisk', 'https://www.wpc.ncep.noaa.gov/heatrisk/'], ['Heat safety', 'https://www.weather.gov/safety/heat']],
    winter: [['WPC winter weather forecasts', 'https://www.wpc.ncep.noaa.gov/wwd/winter_wx.shtml'], ['Winter safety', 'https://www.weather.gov/safety/winter']],
    quake: [['USGS latest earthquakes', 'https://earthquake.usgs.gov/earthquakes/map/'], ['USGS hazard maps', 'https://earthquake.usgs.gov/hazards/']],
    power: [['EIA Grid Monitor', 'https://www.eia.gov/electricity/gridmonitor/'], ['Power outage safety', 'https://www.ready.gov/power-outages']]
  };
  A.why = function (k, r) {
    const facts = (A.S.facts || []).filter(f => f.k === k);
    let t;
    if (r.fc) t = k === 'power'
      ? 'Argus checks sustained winds of at least 40 mph and gusts of at least 58 mph. When both forecasts are available, each day shows the higher percentage.'
      : 'Each percentage is the share of ' + r.fc.model + ' ' + r.fc.label + '.';
    else if (A.S.kind === 'replay') t = 'Argus modeled these percentages for the replay. Historical reports describe what happened.';
    else t = 'This demo estimate uses a background score for the area and season. It is not an official forecast.';
    return { t, links: MORE[k], facts };
  };
})();
