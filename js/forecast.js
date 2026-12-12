/* Argus live forecast from Google WeatherNext 2. Owner: Jad. See PIVOT.md.
   For the live "Right now" view, fetches Google DeepMind's WeatherNext 2 ensemble (64 runs, via Open-Meteo, free for
   non-commercial use, no key, browser CORS allowed) plus the ECMWF IFS ensemble (51 runs) for wind gusts and surface
   humidity, which WeatherNext 2 doesn't provide there.
   For each of the next 7 days and each hazard, the chance is the share of runs that cross a threshold:
     fire   fire weather: any hour with humidity <= 15% and wind >= 25 mph (close to Red Flag criteria)
     flood  heavy rain: 2 in or more in the day
     heat   extreme heat: high of 100°F or more
     winter winter storm: 6 in or more of snow in the day, or a low of 10°F or less
     power  strong wind: sustained wind >= 40 mph (WeatherNext 2) or gusts >= 58 mph (ECMWF IFS)
   Other hazards (hurricanes, severe storms, smoke, earthquakes) keep the existing model and official feeds.
   Results go to A.fc; js/model.js uses them for the live view. The address is sent only as rounded coordinates. */
window.A = window.A || {};
(function () {
  const BASE = 'https://ensemble-api.open-meteo.com/v1/ensemble';
  const U = '&forecast_days=10&timezone=auto&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch';
  A.SRC = A.SRC || {};
  A.SRC.wn2 = ['Google WeatherNext 2 ensemble (via Open-Meteo)', 'https://open-meteo.com/en/docs/google-weathernext-api'];
  A.SRC.ifs = ['ECMWF IFS ensemble (via Open-Meteo)', 'https://open-meteo.com/en/docs/ensemble-api'];
  A.fc = null;

  async function get(url, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (j.error) throw new Error(j.reason); return j; }
    finally { clearTimeout(t); }
  }
  /* Split Open-Meteo hourly data into members: { days: ['2026-12-12', ...], m: [ { var: [[hourly values day 0], ...] } ] } */
  function members(j, vars) {
    const h = j.hourly, days = [...new Set(h.time.map(t => t.slice(0, 10)))].slice(0, 10);
    const idx = days.map(d => h.time.map((t, i) => t.startsWith(d) ? i : -1).filter(i => i >= 0));
    const keys = Object.keys(h).filter(k => k.startsWith(vars[0]) && (k === vars[0] || /_member\d+$/.test(k))).map(k => k.slice(vars[0].length));
    return { days, m: keys.map(suf => Object.fromEntries(vars.map(v => [v, idx.map(ix => ix.map(i => h[v + suf]?.[i]))]))) };
  }
  const max = a => a.length ? Math.max(...a) : NaN, min = a => a.length ? Math.min(...a) : NaN, sum = a => a.reduce((s, x) => s + x, 0);
  const pctl = (a, q) => { const s = a.filter(x => !isNaN(x)).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN; };
  /* For each day: share of members where hit(member, day) is true, and the members' values for the receipt. */
  function odds(E, fields, hit, val) {
    return E.days.map((_, d) => {
      const ok = E.m.filter(mb => fields.every(v => mb[v][d].every(Number.isFinite)));
      const n = ok.filter(mb => hit(mb, d)).length;
      return { p: ok.length ? n / ok.length : 0, n, of: ok.length, v: ok.map(mb => val(mb, d)) };
    });
  }
  const NAME = { wn2: 'Google WeatherNext 2', ifs: 'ECMWF IFS' };
  /* low: true when lower values are worse (humidity). A row may carry its own label/src/unit (wind picks the stronger model per day). */
  function pack(rows, label, unit, src, extra, low) {
    const p = Array.from({ length: 7 }, (_, i) => rows[i]?.of ? rows[i].p : null);
    if (p.every(v => v === null)) return null;
    const pd = p.indexOf(Math.max(...p.filter(Number.isFinite))), r = rows[pd];
    const s = r.src || src;
    return { p, pd, n: r.n, of: r.of, label: r.label || label, src: s, model: NAME[s], unit: r.unit || unit, med: pctl(r.v, .5), hi: pctl(r.v, low ? .1 : .9), extra };
  }

  async function load(la, lo) {
    const q = `?latitude=${la.toFixed(2)}&longitude=${lo.toFixed(2)}`;
    const [wn, ifs] = await Promise.allSettled([
      get(BASE + q + '&models=google_weathernext2_ensemble&hourly=temperature_2m,relative_humidity_2m,precipitation,snowfall,wind_speed_10m' + U, 12000),
      get(BASE + q + '&models=ecmwf_ifs025_ensemble&hourly=wind_gusts_10m,relative_humidity_2m,wind_speed_10m' + U, 12000)]);
    if (wn.status !== 'fulfilled') throw wn.reason;
    const W = members(wn.value, ['temperature_2m', 'relative_humidity_2m', 'precipitation', 'snowfall', 'wind_speed_10m']);
    const G = ifs.status === 'fulfilled' ? members(ifs.value, ['wind_gusts_10m', 'relative_humidity_2m', 'wind_speed_10m']) : null;
    const hz = {};
    /* Fire weather needs humidity, which WeatherNext 2 doesn't output at the surface on Open-Meteo; use ECMWF IFS runs (humidity and wind from the same run). */
    const hasRH = E => E && E.m.some(m => m.relative_humidity_2m.some(d => d.some(Number.isFinite)));
    const FE = hasRH(W) ? W : hasRH(G) ? G : null;
    if (FE) hz.fire = pack(odds(FE, ['relative_humidity_2m', 'wind_speed_10m'], (m, d) => m.relative_humidity_2m[d].some((rh, i) => rh <= 15 && m.wind_speed_10m[d][i] >= 25), (m, d) => min(m.relative_humidity_2m[d])),
      'runs with fire weather (humidity 15% or lower with 25+ mph wind)', '% lowest humidity', FE === W ? 'wn2' : 'ifs', null, true);
    hz.flood = pack(odds(W, ['precipitation'], (m, d) => sum(m.precipitation[d]) >= 2, (m, d) => sum(m.precipitation[d])), 'runs with 2+ in of rain in a day', ' in of rain', 'wn2');
    hz.heat = pack(odds(W, ['temperature_2m'], (m, d) => max(m.temperature_2m[d]) >= 100, (m, d) => max(m.temperature_2m[d])), 'runs with a high of 100°F or more', '°F high', 'wn2');
    hz.winter = pack(odds(W, ['snowfall', 'temperature_2m'], (m, d) => sum(m.snowfall[d]) >= 6 || min(m.temperature_2m[d]) <= 10, (m, d) => sum(m.snowfall[d])), 'runs with 6+ in of snow or a low of 10°F or less', ' in of snow', 'wn2');
    const sw = odds(W, ['wind_speed_10m'], (m, d) => max(m.wind_speed_10m[d]) >= 40, (m, d) => max(m.wind_speed_10m[d]));
    const gw = G ? odds(G, ['wind_gusts_10m'], (m, d) => max(m.wind_gusts_10m[d]) >= 58, (m, d) => max(m.wind_gusts_10m[d])) : null;
    const SW = { src: 'wn2', label: 'runs with 40+ mph sustained wind', unit: ' mph wind' }, GU = { src: 'ifs', label: 'runs with gusts of 58+ mph', unit: ' mph gusts' };
    const pw = pack(sw.map((r, d) => gw && gw[d] && (!r.of || gw[d].p > r.p) ? { ...gw[d], ...GU } : { ...r, ...SW }), '', '', 'wn2',
      gw ? { gust: pack(gw.map(r => ({ ...r, ...GU })), '', '', 'ifs') } : null);
    hz.power = pw;
    const day0 = W.days[0];
    return { la, lo, at: new Date(), days: W.days, day0, hz, runs: W.m.length, gustRuns: G ? G.m.length : 0 };
  }

  let seq = 0;
  A.loadForecast = async function (la, lo) {
    const my = ++seq;
    try {
      const fc = await load(la, lo);
      if (my !== seq) return;
      A.fc = fc;
    } catch {
      if (my !== seq) return;
      A.fc = null;
    }
    A.rerender();
  };
  /* The forecast for a hazard at this spot, or null (only for the live view, near where it was fetched). */
  A.fcFor = (la, lo, k) => {
    const f = A.fc;
    if (!f || !A.S || A.S.id !== 'week' || Math.abs(f.la - la) > .06 || Math.abs(f.lo - lo) > .06) return null;
    return f.hz[k] || null;
  };
  document.addEventListener('argus:place', e => { const d = e.detail || {}; if (d.scenario === 'week' && isFinite(d.la)) { A.fc = undefined; A.loadForecast(d.la, d.lo); } });
})();
