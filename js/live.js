/* Argus live data. Owner: Backend track.
   NWS (api.weather.gov) and USGS feeds allow browser CORS, so the static site fetches them directly.
   Inside the Claude artifact preview these are blocked, and the app falls back to scenario data. */
window.A = window.A || {};
(function () {
  A.live = { ok: null, quakes: null, alerts: null, point: null, at: null };
  async function get(url, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 7000);
    try { const r = await fetch(url, { signal: ac.signal, headers: { Accept: 'application/geo+json, application/json' } }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  A.loadLive = async function () {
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
