/* Argus live data. Owner: Backend track.
   NWS (api.weather.gov) and USGS feeds allow browser CORS, so the static site fetches them directly.
   Inside the Claude artifact preview these are blocked, and the app falls back to scenario data. */
window.A = window.A || {};
(function () {
  A.live = { ok: null, quakes: null, alerts: null, point: null, at: null, spc: null, spcAt: null, storms: null };
  async function get(url, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 7000);
    try { const r = await fetch(url, { signal: ac.signal, headers: { Accept: 'application/geo+json, application/json' } }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  /* SPC Day 1 convective outlook odds and NHC active storms. Failure-tolerant: any feed that fails stays null. */
  const SPC = 'https://www.spc.noaa.gov/products/outlook/', SPC_PAGE = SPC + 'day1otlk.html';
  let official = null;
  function loadOfficial() {
    if (official) return official;
    official = Promise.allSettled([
      get(SPC + 'day1otlk_torn.lyr.geojson', 10000), get(SPC + 'day1otlk_wind.lyr.geojson', 10000), get(SPC + 'day1otlk_hail.lyr.geojson', 10000),
      get('https://www.nhc.noaa.gov/CurrentStorms.json', 10000)]).then(([t, w, h, n]) => {
      const feats = r => r.status === 'fulfilled' && r.value && Array.isArray(r.value.features) ? r.value.features.filter(f => f && f.geometry) : null;
      const spc = { torn: feats(t), wind: feats(w), hail: feats(h) };
      if (spc.torn || spc.wind || spc.hail) { A.live.spc = spc; A.live.spcAt = new Date(); }
      if (n.status === 'fulfilled' && n.value && Array.isArray(n.value.activeStorms)) {
        A.live.storms = n.value.activeStorms.map(s => ({
          name: s.name || s.id || 'Storm', classification: s.classification || '', intensity: s.intensity != null ? +s.intensity : null,
          lat: num(s.latitudeNumeric != null ? s.latitudeNumeric : s.latitude), lon: num(s.longitudeNumeric != null ? s.longitudeNumeric : s.longitude),
          url: (s.publicAdvisory && s.publicAdvisory.url) || 'https://www.nhc.noaa.gov/', at: s.lastUpdate || null
        })).filter(s => isFinite(s.lat) && isFinite(s.lon));
      }
      official = null;
      return { spc: !!A.live.spc, storms: !!A.live.storms };
    }).catch(() => { official = null; return { spc: false, storms: false }; });
    return official;
  }
  function num(v) { if (typeof v === 'number') return v; const m = /^\s*(-?[\d.]+)\s*([NSEW])?/i.exec(String(v || '')); if (!m) return NaN; const x = +m[1]; return /[SW]/i.test(m[2] || '') ? -Math.abs(x) : x; }
  function pct(p) { // SPC LABEL is '0.05' (fraction) or DN is 5 (percent); 'SIGN' hatching is skipped
    const l = parseFloat(p && p.LABEL), d = parseFloat(p && p.DN);
    if (isFinite(l)) return l > 0 && l < 1 ? Math.round(l * 100) : l;
    return isFinite(d) && !/sign/i.test(String(p && p.LABEL || '')) ? d : 0;
  }
  function ring(pt, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
  function poly(pt, rings) { if (!rings.length || !ring(pt, rings[0])) return false; for (let k = 1; k < rings.length; k++) if (ring(pt, rings[k])) return false; return true; }
  function inside(f, lo, la) {
    const g = f.geometry; if (!g) return false;
    // d3.geoContains assumes d3's winding; only trust it when the feature isn't inverted (area under a hemisphere)
    if (window.d3 && d3.geoContains && d3.geoArea) { try { if (d3.geoArea(f) < 2 * Math.PI) return d3.geoContains(f, [lo, la]); } catch (e) { } }
    if (g.type === 'Polygon') return poly([lo, la], g.coordinates);
    if (g.type === 'MultiPolygon') return g.coordinates.some(c => poly([lo, la], c));
    return false;
  }
  A.spcAt = function (la, lo) {
    const s = A.live.spc; if (!s || la == null || lo == null) return null;
    const odds = fs => (fs || []).reduce((m, f) => /sign/i.test(String(f.properties && f.properties.LABEL || '')) ? m : (inside(f, lo, la) ? Math.max(m, pct(f.properties)) : m), 0);
    return { torn: odds(s.torn), wind: odds(s.wind), hail: odds(s.hail) };
  };
  function km(a, b, c, d) { const R = 6371, r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); }
  /* Official-source summary for the UI: [{src, label, value, url, at}]. Renders nothing. */
  A.liveOfficial = function (la, lo) {
    const out = []; if (la == null || lo == null) return out;
    const o = A.spcAt(la, lo), at = A.live.spcAt;
    if (o) [['torn', 'Tornado odds today'], ['wind', 'Damaging wind odds today'], ['hail', 'Large hail odds today']].forEach(([k, label]) => {
      if (o[k] > 0) out.push({ src: 'NOAA Storm Prediction Center', label, value: o[k] + '%', url: SPC_PAGE, at });
    });
    for (const s of A.live.storms || []) {
      const d = km(la, lo, s.lat, s.lon);
      if (d <= 800) out.push({ src: 'National Hurricane Center', label: [s.classification, s.name].filter(Boolean).join(' ') + ' (' + Math.round(d) + ' km away)', value: s.intensity != null ? s.intensity + ' kt' : '', url: s.url, at: s.at ? new Date(s.at) : null });
    }
    return out;
  };
  A.loadLive = async function () {
    A.live.extra = loadOfficial(); // SPC + NHC run alongside the core feeds; not awaited, so A.live.ok is never delayed
    const [q, a] = await Promise.allSettled([
      get('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson'),
      get('https://api.weather.gov/alerts/active?status=actual&message_type=alert&severity=Extreme,Severe,Moderate', 12000)]);
    if (q.status === 'fulfilled') A.live.quakes = q.value.features.filter(f => f.geometry).map(f => ({ la: f.geometry.coordinates[1], lo: f.geometry.coordinates[0], mag: f.properties.mag || 0, place: f.properties.place || '', time: f.properties.time, url: f.properties.url }));
    if (a.status === 'fulfilled') A.live.alerts = a.value.features.map(f => ({ geometry: f.geometry, event: f.properties.event, headline: f.properties.headline, area: f.properties.areaDesc, sender: f.properties.senderName, sent: f.properties.sent, ends: f.properties.ends || f.properties.expires, url: f.properties['@id'] }));
    A.live.ok = q.status === 'fulfilled' || a.status === 'fulfilled';
    A.live.at = new Date();
    return A.live.ok;
  };
  A.pointAlerts = async function (la, lo) {
    if (A.live.ok === false) return null;
    try { const j = await get(`https://api.weather.gov/alerts/active?point=${la.toFixed(4)},${lo.toFixed(4)}`, 6000); A.live.point = j.features.map(f => ({ event: f.properties.event, headline: f.properties.headline, sender: f.properties.senderName, sent: f.properties.sent, ends: f.properties.ends || f.properties.expires, url: f.properties['@id'] })); return A.live.point; }
    catch (e) { A.live.point = null; return null; }
  };
  A.geocode = async function (q) {
    if (A.live.ok === false) return null;
    try { const j = await get('https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=us&limit=1&q=' + encodeURIComponent(q), 5000); if (j && j[0]) return { la: +j[0].lat, lo: +j[0].lon, label: j[0].display_name.split(',').slice(0, 3).join(',') }; }
    catch (e) { }
    return null;
  };
})();
