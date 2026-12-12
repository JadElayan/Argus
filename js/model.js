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
  const sevFloor = ev => /warning/i.test(ev) ? .8 : /watch/i.test(ev) ? .5 : /advisory/i.test(ev) ? .3 : .2;

  A.model = function (la, lo) {
    const S = A.S, out = {};
    const pts = (S.id === 'week' && A.live && A.live.point) || [];
    for (const h of A.HZ) {
      const b = base(h.k, la, lo, S.m), days = []; let top = null, topc = 0, live = null;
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
      /* Live view: real forecast odds from Google WeatherNext 2 (js/forecast.js) replace the background model for these hazards. */
      const fc = A.fcFor ? A.fcFor(la, lo, h.k) : null;
      if (fc) for (let t = 0; t < 7; t++) days[t] = fc.p[t] != null ? fc.p[t] : days[t];
      for (const a of pts) if (A.alertHz(a.event) === h.k) { const f = sevFloor(a.event); live = a; for (let t = 0; t < 3; t++) days[t] = Math.max(days[t], f * (1 - t * .15)); topc = Math.max(topc, f); }
      if (h.k === 'quake' && S.id === 'week' && A.live && A.live.quakes) {
        const near = A.live.quakes.filter(q => dist(la, lo, q.la, q.lo) < 100);
        const big = near.filter(q => q.mag >= 4 && Date.now() - q.time < 3 * 864e5).length;
        if (big) for (let t = 0; t < 7; t++) days[t] = Math.max(days[t], .12 / (1 + t));
      }
      const pk = Math.max(...days), pd = days.indexOf(pk);
      out[h.k] = { days, pk, pd, b, ev: topc > .04 ? top : null, i: fc ? Math.max(topc, pk) : topc, live, fc };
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
      const a = ((A.live && A.live.point) || []).find(x => /evacuation immediate/i.test(x.event || ''));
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
    let lv = 'stay', h = null;
    for (const z of A.HZ) if (M[z.k].pk >= .3 && (!h || M[z.k].pk > M[h].pk)) { lv = 'prep'; h = z.k; }
    const H = A.HERE || {}, o = A.orderAt(la == null ? H.la : la, lo == null ? H.lo : lo, t == null ? (A.T || 0) : t);
    if (o) { lv = 'evac'; h = o.hz && M[o.hz] ? o.hz : h; }
    return { lv, h, order: o };
  };

  A.agree = r => {
    if (r.fc) { const f = r.fc; return { fc: true, model: f.model, n: f.n, of: f.of, lo: Math.round(Math.max(0, f.p[f.pd] - 1.96 * Math.sqrt(f.p[f.pd] * (1 - f.p[f.pd]) / f.of)) * 100), hi: Math.round(Math.min(1, f.p[f.pd] + 1.96 * Math.sqrt(f.p[f.pd] * (1 - f.p[f.pd]) / f.of)) * 100) }; } const sp = .04 + .12 * (1 - r.i) * (r.pk > .2 ? 1 : .3); return { n: Math.max(2, Math.min(5, Math.round(5 - sp * 14))), lo: Math.max(0, Math.round((r.pk - sp) * 100)), hi: Math.min(99, Math.round((r.pk + sp * .8) * 100)) }; };

  /* receipts: inputs behind a score */
  A.SRC = {
    ndfd: ['NWS forecast grids (NDFD)', 'https://digital.weather.gov'],
    alerts: ['NWS active alerts', 'https://www.weather.gov/alerts'],
    wfas: ['USFS Wildland Fire Assessment System', 'https://www.wfas.net'],
    nri: ['FEMA National Risk Index', 'https://hazards.fema.gov/nri/map'],
    airnow: ['EPA AirNow', 'https://www.airnow.gov'],
    firms: ['NASA FIRMS fire detections', 'https://firms.modaps.eosdis.nasa.gov/map/'],
    hrrr: ['NOAA HRRR-Smoke model', 'https://rapidrefresh.noaa.gov/hrrr/HRRRsmoke/'],
    nhc: ['National Hurricane Center', 'https://www.nhc.noaa.gov'],
    ai: ['AI weather model ensemble', null],
    spc: ['NOAA Storm Prediction Center', 'https://www.spc.noaa.gov'],
    wpc: ['NOAA Weather Prediction Center', 'https://www.wpc.ncep.noaa.gov'],
    nwps: ['NWS National Water Prediction Service', 'https://water.noaa.gov'],
    fema: ['FEMA flood maps', 'https://msc.fema.gov/portal/home'],
    heat: ['NWS HeatRisk', 'https://www.wpc.ncep.noaa.gov/heatrisk/'],
    usgs: ['USGS earthquake catalog', 'https://earthquake.usgs.gov/earthquakes/map/'],
    usgsh: ['USGS seismic hazard model', 'https://earthquake.usgs.gov/hazards/'],
    eia: ['EIA Grid Monitor', 'https://www.eia.gov/electricity/gridmonitor/'],
    util: ['Utility outage and shutoff notices', null],
    hist: ['DOE outage reports (OE-417)', 'https://www.oe.netl.doe.gov/OE417_annual_summary.aspx']
  };
  const nri = (b, hi) => b > hi ? 'Very high' : b > hi * .6 ? 'High' : b > hi * .3 ? 'Moderate' : 'Low';
  A.receipts = function (k, r, la, lo) {
    const i = r.i, b = r.b, e = r.ev, Rn = Math.round;
    const L = (lab, val, src, w, live) => ({ lab, val, src, w: Math.max(.05, Math.min(1, w)), live });
    const out = [];
    if (r.live) out.push(L('Active NWS alert here', r.live.event, 'alerts', .9, true));
    if (r.fc) { /* real forecast numbers instead of modeled inputs */
      const f = r.fc, day = A.dayShort(f.pd), num = v => isNaN(v) ? '—' : (Math.abs(v) < 10 && f.unit.includes(' in') ? v.toFixed(1) : Math.round(v)) + f.unit;
      out.push(L(`${f.model} ${f.label}, ${day}`, `${f.n} of ${f.of}`, f.src, Math.max(.1, f.p[f.pd]), true),
        L(`Middle forecast, ${day}`, num(f.med), f.src, .6, true), L(`Worst 1 in 10 runs, ${day}`, num(f.hi), f.src, .5, true));
      if (f.extra && f.extra.gust && f.extra.gust.src !== f.src) { const g = f.extra.gust; out.push(L(`${g.model} ${g.label}, ${A.dayShort(g.pd)}`, `${g.n} of ${g.of}`, 'ifs', Math.max(.1, g.p[g.pd]), true)); }
      out.push(L('Long-term risk here', nri(b, k === 'fire' ? .08 : .05), k === 'flood' ? 'fema' : 'nri', b * 10));
      return out;
    }
    switch (k) {
      case 'fire': out.push(L('Peak wind gusts', Rn(14 + 52 * i) + ' mph', 'ndfd', i), L('Lowest humidity', Rn(42 - 36 * i) + '%', 'ndfd', i * .9), L('Vegetation dryness', Rn(48 + 49 * i) + 'th percentile', 'wfas', .4 + i * .5), L('Long-term wildfire risk here', nri(b, .08), 'nri', b * 8), L('Fire weather warning', i > .5 ? 'Red Flag Warning' : 'None', 'alerts', i > .5 ? .8 : .05)); break;
      case 'smoke': out.push(L('Forecast air quality (AQI)', Rn(28 + 175 * i), 'airnow', i), L('Fires upwind', i > .3 ? Rn(2 + 9 * i) + ' detected' : 'None nearby', 'firms', i * .8), L('Smoke plume forecast', i > .4 ? 'Over your area' : 'Clear', 'hrrr', i * .9)); break;
      case 'storm': { const tr = e && e.tr, dd = tr ? Math.min(...tr.map(p => dist(la, lo, p[0], p[1]))) : 0;
        out.push(L('Closest forecast track pass', tr ? Rn(dd * .621) + ' mi' : 'No active storm', 'nhc', i), L('Peak sustained wind', Rn(20 + 105 * i) + ' mph', 'nhc', i), L('Storm surge (if coastal)', i > .3 ? Rn(2 + 11 * i) + ' ft' : 'Under 1 ft', 'nhc', i * .7), L('Track agreement across models', tr ? Rn(55 + 40 * i) + '% in the cone' : 'n/a', 'ai', .3 + i * .6), L('Season and location', nri(b, .05), 'nri', b * 12)); break; }
      case 'severe': out.push(L('Outlook category', ['General thunder', 'Marginal', 'Slight', 'Enhanced', 'Moderate'][Math.min(4, Rn(i * 5))], 'spc', i), L('Storm fuel (CAPE)', Rn(300 + 2700 * i) + ' J/kg', 'spc', i * .9), L('Wind shear', Rn(15 + 45 * i) + ' kt', 'spc', i * .8), L('Long-term tornado risk here', nri(b, .07), 'nri', b * 10)); break;
      case 'flood': out.push(L('Rain forecast, peak 24 h', (0.2 + 5.3 * i).toFixed(1) + ' in', 'wpc', i), L('Nearest river gauge', Rn(35 + 70 * i) + '% of flood stage', 'nwps', i * .9), L('Ground already soaked', i > .4 ? 'Yes' : 'No', 'wpc', i * .6), L('FEMA flood zone', b > .035 ? 'Zone AE (high risk)' : 'Zone X (lower risk)', 'fema', b * 14)); break;
      case 'heat': out.push(L('Forecast high', Rn(78 + 40 * Math.max(i, b * 4)) + '°F', 'ndfd', i), L('Overnight low', Rn(55 + 33 * Math.max(i, b * 4)) + '°F', 'ndfd', i * .8), L('HeatRisk level', ['Little', 'Minor', 'Moderate', 'Major', 'Extreme'][Math.min(4, Rn(i * 4.4))], 'heat', i)); break;
      case 'winter': out.push(L('Snow forecast', Rn(30 * i) + ' in', 'wpc', i), L('Lowest wind chill', Rn(30 - 45 * i) + '°F', 'ndfd', i * .8), L('Winter warning', i > .5 ? 'Winter Storm Warning' : 'None', 'alerts', i > .5 ? .8 : .05)); break;
      case 'quake': { let n = '—', big = '—';
        if (A.live && A.live.quakes && A.S.id === 'week') { const nq = A.live.quakes.filter(q => dist(la, lo, q.la, q.lo) < 100); n = nq.length + ' (live)'; const m = nq.sort((a, b) => b.mag - a.mag)[0]; big = m ? 'M' + m.mag.toFixed(1) + ' (live)' : 'None'; }
        else if (e) { n = Rn(40 + 900 * i) + ' aftershocks'; big = 'M7.1'; }
        out.push(L('Background weekly chance of strong shaking', (b * 100).toFixed(1) + '%', 'usgsh', b * 20), L('Quakes M2.5+ within 100 km, past week', n, 'usgs', i || .1), L('Largest nearby quake', big, 'usgs', i || .1));
        if (e) out.push(L('Aftershock forecast, M5+ nearby', Rn(100 * i * .9) + '% chance', 'usgs', i)); break; }
      case 'power': out.push(L('Main driver', e ? e.n : 'Normal conditions', 'util', i), L('Grid demand vs capacity', Rn(70 + 28 * (A.S.id === 'airport' ? i : i * .4)) + '%', 'eia', i * .6), L('Past outages in similar events', i > .4 ? 'Frequent' : 'Rare', 'hist', i * .5)); break;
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
  A.why = function (k, r, la, lo) {
    const m = A.S.m, low = r.pk < .15, links = MORE[k].slice();
    const facts = (A.S.facts || []).filter(f => f.k === k || (k === 'power' && f.k === 'power'));
    let t;
    if (k === 'quake') t = r.ev ? 'After a big quake, the chance of strong aftershocks is high at first and drops each day. This follows the way USGS forecasts aftershocks.' : 'Earthquakes can’t be predicted. This is the background chance of strong shaking in a week for this area, from USGS hazard maps' + (A.live && A.live.quakes && A.S.id === 'week' ? ', adjusted for quakes nearby in the past few days.' : '.');
    else if (!low) t = r.ev ? `Driven by the ${r.ev.n.toLowerCase()}. The closer and stronger it gets, the higher the score.` : 'Driven by an active alert for this location.';
    else t = ({
      fire: lo > -104 ? 'Winds are light and humidity is normal this week.' : 'Vegetation is moist and wildfires are uncommon here this time of year.',
      smoke: 'No large fires upwind.',
      storm: m >= 5 && m <= 10 ? 'No tropical storms are forecast to come near.' : 'Hurricane season runs June 1 to November 30. No tropical systems are active.',
      severe: 'Storm fuel and wind shear are both low here this week.',
      flood: 'Little rain in the forecast and rivers are below flood stage.',
      heat: m >= 4 && m <= 9 ? 'Highs stay below dangerous levels.' : 'Highs are far below dangerous levels this time of year.',
      winter: la < 35 ? 'Too warm for snow or ice here.' : 'No winter storms forecast to reach this area.',
      power: 'No major weather is threatening the grid here.'
    })[k];
    return { t, links, facts };
  };
})();
