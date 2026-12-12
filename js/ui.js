/* Argus page: verdict, official sources, 7-day outlook, help, feed, search, timeline. Owner: Frontend track. */
window.A = window.A || {};
(function () {
  const $ = s => document.querySelector(s);
  A.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = A.esc, pct = p => Math.round(p * 100);

  /* ---------- dates ---------- */
  const dayDate = t => { const d = new Date(A.S.d0); d.setDate(d.getDate() + t); return d; };
  A.dayShort = t => A.S.kind === 'replay' ? dayDate(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : t === 0 ? 'Today' : dayDate(t).toLocaleDateString('en-US', { weekday: 'short' });
  const dayLong = t => A.S.kind === 'replay' ? dayDate(t).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : t === 0 ? 'today' : t === 1 ? 'tomorrow' : dayDate(t).toLocaleDateString('en-US', { weekday: 'long' });

  /* ---------- mascot: Argus, a round blue guardian with bunny ears ---------- */
  A.mascot = function (mood, s) {
    s = s || 48;
    const tilt = mood === 'evac' ? 0 : mood === 'prep' ? -4 : -10;
    const eyes = mood === 'evac' ? '<circle cx="40" cy="60" r="5.5" fill="#0a1430"/><circle cx="60" cy="60" r="5.5" fill="#0a1430"/>' : '<rect x="36.5" y="53" width="7" height="13" rx="3.5" fill="#0a1430"/><rect x="56.5" y="53" width="7" height="13" rx="3.5" fill="#0a1430"/>';
    const mouth = mood === 'evac' ? '<ellipse cx="50" cy="74" rx="3.2" ry="3.8" fill="#0a1430"/>' : mood === 'prep' ? '<path d="M45 73H55" stroke="#0a1430" stroke-width="2.6" stroke-linecap="round"/>' : '<path d="M45 72Q50 76 55 72" stroke="#0a1430" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" role="img" aria-label="Argus"><g transform="rotate(${tilt} 36 38)"><rect x="27" y="4" width="17" height="42" rx="8.5" fill="#3d7bff"/><rect x="32" y="11" width="7" height="27" rx="3.5" fill="#9cc0ff"/></g><g transform="rotate(${-tilt} 64 38)"><rect x="56" y="4" width="17" height="42" rx="8.5" fill="#3d7bff"/><rect x="61" y="11" width="7" height="27" rx="3.5" fill="#9cc0ff"/></g><rect x="18" y="34" width="64" height="56" rx="24" fill="#3d7bff"/><path d="M58 34h0a24 24 0 0 1 24 24v8a24 24 0 0 1-24 24h-4c14-6 20-22 16-40-2-8-6-13-12-16Z" fill="#2f63e0"/>${eyes}<circle cx="31" cy="70" r="4" fill="#ff9cc2" opacity=".55"/><circle cx="69" cy="70" r="4" fill="#ff9cc2" opacity=".55"/>${mouth}<rect x="30" y="86" width="14" height="8" rx="4" fill="#2f63e0"/><rect x="56" y="86" width="14" height="8" rx="4" fill="#2f63e0"/></svg>`;
  };

  /* ---------- gazetteer (offline fallback for search) ---------- */
  const CITIES = `Irvine|CA|33.684|-117.826;Anaheim|CA|33.836|-117.914;Santa Ana|CA|33.745|-117.868;Huntington Beach|CA|33.660|-117.999;Costa Mesa|CA|33.641|-117.919;Newport Beach|CA|33.619|-117.929;Fullerton|CA|33.870|-117.925;Mission Viejo|CA|33.600|-117.672;Laguna Beach|CA|33.542|-117.783;Orange|CA|33.788|-117.853;Yorba Linda|CA|33.889|-117.813;Lake Forest|CA|33.647|-117.689;Tustin|CA|33.746|-117.826;San Clemente|CA|33.427|-117.612;Los Angeles|CA|34.052|-118.244;Long Beach|CA|33.770|-118.194;Pasadena|CA|34.148|-118.144;Malibu|CA|34.026|-118.780;Riverside|CA|33.953|-117.396;San Bernardino|CA|34.108|-117.290;Palm Springs|CA|33.830|-116.545;San Diego|CA|32.716|-117.161;Santa Barbara|CA|34.420|-119.698;Bakersfield|CA|35.373|-119.019;Fresno|CA|36.738|-119.787;San Jose|CA|37.338|-121.886;San Francisco|CA|37.775|-122.419;Oakland|CA|37.804|-122.271;Sacramento|CA|38.582|-121.494;Chico|CA|39.729|-121.837;Paradise|CA|39.760|-121.622;Redding|CA|40.587|-122.392;Eureka|CA|40.802|-124.164;Portland|OR|45.515|-122.679;Eugene|OR|44.052|-123.087;Medford|OR|42.327|-122.873;Bend|OR|44.058|-121.315;Seattle|WA|47.606|-122.332;Tacoma|WA|47.253|-122.444;Olympia|WA|47.038|-122.900;Spokane|WA|47.659|-117.426;Aberdeen|WA|46.975|-123.815;Boise|ID|43.615|-116.202;Reno|NV|39.530|-119.814;Las Vegas|NV|36.170|-115.140;Phoenix|AZ|33.448|-112.074;Tucson|AZ|32.222|-110.975;Flagstaff|AZ|35.198|-111.651;Yuma|AZ|32.693|-114.628;Salt Lake City|UT|40.761|-111.891;Albuquerque|NM|35.084|-106.650;Santa Fe|NM|35.687|-105.938;Denver|CO|39.739|-104.990;Colorado Springs|CO|38.834|-104.821;Boulder|CO|40.015|-105.271;Cheyenne|WY|41.140|-104.820;Billings|MT|45.783|-108.500;Missoula|MT|46.872|-113.994;Fargo|ND|46.877|-96.790;Sioux Falls|SD|43.546|-96.731;Omaha|NE|41.257|-95.935;Lincoln|NE|40.814|-96.703;Wichita|KS|37.687|-97.330;Kansas City|MO|39.100|-94.579;St. Louis|MO|38.627|-90.199;Oklahoma City|OK|35.468|-97.516;Tulsa|OK|36.154|-95.993;Moore|OK|35.339|-97.487;Dallas|TX|32.777|-96.797;Fort Worth|TX|32.755|-97.331;Austin|TX|30.267|-97.743;San Antonio|TX|29.424|-98.494;Houston|TX|29.760|-95.370;Galveston|TX|29.301|-94.798;Corpus Christi|TX|27.801|-97.396;El Paso|TX|31.762|-106.485;Lubbock|TX|33.578|-101.855;New Orleans|LA|29.951|-90.072;Baton Rouge|LA|30.451|-91.187;Lafayette|LA|30.224|-92.020;Lake Charles|LA|30.213|-93.219;Houma|LA|29.596|-90.719;Shreveport|LA|32.525|-93.750;Jackson|MS|32.299|-90.185;Gulfport|MS|30.367|-89.093;Biloxi|MS|30.396|-88.885;Hattiesburg|MS|31.327|-89.290;Tupelo|MS|34.258|-88.703;Vicksburg|MS|32.353|-90.878;Mobile|AL|30.695|-88.040;Birmingham|AL|33.519|-86.810;Montgomery|AL|32.367|-86.300;Huntsville|AL|34.730|-86.586;Pensacola|FL|30.421|-87.217;Tallahassee|FL|30.438|-84.281;Jacksonville|FL|30.332|-81.656;Orlando|FL|28.538|-81.379;Tampa|FL|27.951|-82.457;Fort Myers|FL|26.640|-81.872;Miami|FL|25.762|-80.192;Miami Beach|FL|25.790|-80.130;Fort Lauderdale|FL|26.122|-80.137;Key West|FL|24.555|-81.780;Atlanta|GA|33.749|-84.388;Savannah|GA|32.081|-81.091;Charleston|SC|32.777|-79.931;Columbia|SC|34.000|-81.035;Myrtle Beach|SC|33.689|-78.887;Charlotte|NC|35.227|-80.843;Raleigh|NC|35.780|-78.639;Wilmington|NC|34.226|-77.945;Asheville|NC|35.595|-82.551;Nashville|TN|36.163|-86.781;Memphis|TN|35.149|-90.049;Knoxville|TN|35.961|-83.921;Louisville|KY|38.253|-85.759;Little Rock|AR|34.746|-92.290;Indianapolis|IN|39.768|-86.158;Chicago|IL|41.878|-87.630;Springfield|IL|39.781|-89.650;Milwaukee|WI|43.039|-87.906;Madison|WI|43.073|-89.401;Minneapolis|MN|44.978|-93.265;Duluth|MN|46.787|-92.101;Des Moines|IA|41.587|-93.625;Detroit|MI|42.331|-83.046;Grand Rapids|MI|42.963|-85.668;Cleveland|OH|41.499|-81.694;Columbus|OH|39.961|-82.999;Cincinnati|OH|39.103|-84.512;Pittsburgh|PA|40.441|-79.996;Erie|PA|42.129|-80.085;Philadelphia|PA|39.953|-75.165;Buffalo|NY|42.886|-78.878;Rochester|NY|43.157|-77.616;Syracuse|NY|43.048|-76.147;Watertown|NY|43.975|-75.911;Albany|NY|42.653|-73.756;New York|NY|40.713|-74.006;Brooklyn|NY|40.678|-73.944;Newark|NJ|40.736|-74.172;Atlantic City|NJ|39.364|-74.423;Baltimore|MD|39.290|-76.612;Washington|DC|38.907|-77.037;Richmond|VA|37.541|-77.436;Virginia Beach|VA|36.853|-75.978;Wilmington|DE|39.740|-75.547;Boston|MA|42.360|-71.059;Providence|RI|41.824|-71.413;Hartford|CT|41.764|-72.685;Burlington|VT|44.476|-73.212;Manchester|NH|42.996|-71.455;Portland|ME|43.659|-70.257;Charleston|WV|38.350|-81.633;Anchorage|AK|61.218|-149.900;Fairbanks|AK|64.838|-147.716;Juneau|AK|58.302|-134.420;Honolulu|HI|21.307|-157.858;Hilo|HI|19.707|-155.082;Lahaina|HI|20.878|-156.683;Rancho Santa Margarita|CA|33.641|-117.603;Trabuco Canyon|CA|33.662|-117.590;Lake Elsinore|CA|33.668|-117.327;Altadena|CA|34.190|-118.131;Wrightwood|CA|34.361|-117.633;Sarasota|FL|27.336|-82.531;St. Petersburg|FL|27.768|-82.640;Clearwater|FL|27.966|-82.800;Siesta Key|FL|27.267|-82.546;Trona|CA|35.763|-117.372;Ridgecrest|CA|35.623|-117.671`.split(';').map(s => { const [a, b, c, d] = s.split('|'); return { n: a, s: b, la: +c, lo: +d, key: (a + ' ' + b).toLowerCase() }; });
  const ZIP = { '92': 'Irvine|CA', '90': 'Los Angeles|CA', '91': 'Pasadena|CA', '93': 'Bakersfield|CA', '94': 'San Francisco|CA', '95': 'Sacramento|CA', '97': 'Portland|OR', '98': 'Seattle|WA', '85': 'Phoenix|AZ', '89': 'Las Vegas|NV', '80': 'Denver|CO', '84': 'Salt Lake City|UT', '87': 'Albuquerque|NM', '77': 'Houston|TX', '75': 'Dallas|TX', '78': 'San Antonio|TX', '70': 'New Orleans|LA', '39': 'Jackson|MS', '33': 'Miami|FL', '32': 'Orlando|FL', '30': 'Atlanta|GA', '10': 'New York|NY', '11': 'Brooklyn|NY', '02': 'Boston|MA', '60': 'Chicago|IL', '14': 'Buffalo|NY', '48': 'Detroit|MI', '55': 'Minneapolis|MN', '73': 'Oklahoma City|OK', '37': 'Nashville|TN', '28': 'Charlotte|NC', '20': 'Washington|DC', '19': 'Philadelphia|PA', '99': 'Anchorage|AK', '96': 'Honolulu|HI' };
  function findCity(q) {
    q = q.toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
    let best = null, bs = 0;
    for (const c of CITIES) { const cn = c.n.toLowerCase().replace(/\./g, ''); if (q.includes(cn)) { let s = cn.length; if (new RegExp('\\b' + c.s.toLowerCase() + '\\b').test(q)) s += 10; if (s > bs) { bs = s; best = c; } } }
    const z = q.match(/\b(\d{5})\b/);
    if (!best && z) { const v = ZIP[z[1].slice(0, 2)]; if (v) { const [n, s] = v.split('|'); best = CITIES.find(c => c.n === n && c.s === s); } }
    return best;
  }
  function nearest(la, lo) { let b = null, bd = 1e9; for (const c of CITIES) { const d = A.geo.dist(la, lo, c.la, c.lo); if (d < bd) { bd = d; b = c; } } return { c: b, d: bd }; }

  /* ---------- state ---------- */
  let M = null, OPEN = null;
  const ACT = {
    fire: ['Pack a go-bag and put it in the car', 'Know two ways out of your neighborhood', 'Sign up for county emergency alerts', 'Leave when told to, or sooner if you feel unsafe'],
    smoke: ['Keep windows closed and run a HEPA filter', 'Limit time outdoors', 'Check on kids, older adults and anyone with asthma'],
    storm: ['Look up your evacuation zone', 'Fill the gas tank and get cash', 'Secure outdoor items and charge phones', 'Leave early if told to; roads jam fast'],
    severe: ['Pick a shelter spot: lowest floor, no windows', 'Keep shoes and a flashlight by the bed', 'Turn on phone emergency alerts'],
    flood: ['Move valuables and medicine upstairs', 'Never drive through flooded roads', 'Know a route to higher ground'],
    heat: ['Spend the hottest hours somewhere cool', 'Drink water before you’re thirsty', 'Check on neighbors without A/C'],
    winter: ['Stock food, water and medicine for 3 days', 'Keep the car tank half full', 'Never run a generator indoors'],
    quake: ['Drop, cover and hold on during shaking', 'Check for gas leaks; shut off gas if you smell it', 'Stay out of damaged buildings'],
    power: ['Charge phones and power banks now', 'Keep a flashlight handy', 'Plan for medicine that needs refrigeration']
  };
  const rc = p => p >= .7 ? 'var(--evac)' : p >= .3 ? 'var(--prep)' : 'var(--stay)';
  function trend(r) {
    const { days, pd, pk } = r;
    if (days.includes(null)) return 'Highest available value is ' + pct(pk) + '% ' + dayLong(pd) + '. A dash means the forecast is unavailable.';
    if (days.every(p => p === pk)) return pct(pk) + '% each day.';
    const after = days.findIndex((p, t) => t > pd && pct(p) < pct(pk));
    const peak = 'Peaks ' + dayLong(pd) + ' at ' + pct(pk) + '%';
    return peak + (after < 0 ? '.' : ', then falls to ' + pct(days[after]) + '% ' + dayLong(after) + '.');
  }
  const weather = { fire: 'Fire weather', flood: 'Heavy rain', heat: 'Extreme heat', winter: 'Heavy snow or extreme cold', power: 'Strong wind' };
  const hazardName = k => M[k].fc ? weather[k] : A.HN[k].n;
  const until = a => a.ends ? 'Until ' + new Date(a.ends).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '';

  function recommendation({ order, alert, h }) {
    if (order) return {
      label: 'Evacuate', title: order.title, source: order.by + ' · ' + order.when,
      url: order.url, action: 'Read the official order'
    };
    if (alert) return {
      label: 'Prepare', title: alert.event, source: alert.sender || 'National Weather Service', time: until(alert),
      url: alert.url, action: h ? ACT[h][0] : 'Read the official alert for local instructions'
    };
    if (A.S.id !== 'week') {
      const showPeak = A.S.asOf || (A.S.kind === 'sim' && h), hk = h || (A.S.asOf ? 'storm' : null);
      const day = showPeak ? M[hk].pd : Math.floor(A.T);
      const top = hk || A.HZ.reduce((a, b) => M[a.k].days[day] >= M[b.k].days[day] ? a : b).k;
      return {
        label: h ? 'Prepare' : 'Stay', title: hazardName(top),
        source: `${pct(M[top].days[day])}% · ${showPeak ? (A.S.asOf ? 'Forecast peak, ' + Math.round(M[top].days[day] * 50) + ' of 50 runs,' : 'Simulated peak') : 'Modeled estimate for'} ${dayLong(day)}`,
        action: h ? ACT[h][0] : 'No modeled risk reaches 30% on this day'
      };
    }
    if (h) {
      const r = M[h];
      return { label: 'Prepare', title: hazardName(h), source: `${pct(r.pk)}% of ${r.fc.model} runs meet the threshold ${dayLong(r.pd)}`, action: ACT[h][0] };
    }
    const other = A.activeAlerts()[0];
    if (other) return { label: 'Local alert', title: other.event, source: other.sender || 'National Weather Service', time: until(other), url: other.url };
    if (A.live.point === undefined || A.fc === undefined) return { label: 'Checking', title: 'Looking up local conditions' };
    if (!A.live.point) return { label: 'Limited data', title: 'Local alerts unavailable', source: 'Check the National Weather Service for current alerts.', url: A.SRC.alerts[1] };
    return {
      label: 'Stay informed', title: 'No active NWS alerts',
      source: Object.values(M).some(r => r.fc) ? 'The available forecasts are below the 30% preparation threshold.' : 'Live forecasts are unavailable. Check the National Weather Service for updates.'
    };
  }

  function renderRec() {
    const L = A.level(M), rec = recommendation(L);
    const limited = A.S.id === 'week' && (A.live.point == null || !A.fc || A.activeAlerts().length);
    const tone = L.lv === 'stay' && limited ? 'limited' : L.lv;
    const source = rec.url && !L.order ? link(rec.url, rec.source) : esc(rec.source);
    $('#rec').innerHTML = `<div class="rec ${tone}">
      <div class="rec-head"><div>
        <h2 class="verdict">${esc(rec.title)}</h2>
        ${source ? `<p class="rec-source">${source}${rec.time ? `<span>${esc(rec.time)}</span>` : ''}</p>` : ''}
      </div><span class="rec-m" aria-hidden="true">${A.mascot(L.lv, 62)}</span></div>
      <p class="rec-action"><strong class="lv">${esc(rec.label)}.</strong>${rec.action && !L.order ? ` ${esc(rec.action)}.` : ''}</p>
      <div class="rec-links">
        ${L.order ? link(rec.url, rec.action) : ''}
        <button type="button" data-view="help">What to do</button>
        <button type="button" data-view="week">7-day outlook</button>
      </div>
    </div>`;
    $('#rec').querySelectorAll('button').forEach(b => b.onclick = () => A.view(b.dataset.view));
    $('#mas').innerHTML = A.mascot(L.lv, 50);
    const alerts = A.activeAlerts();
    const featured = L.alert || (!L.order && !L.h ? alerts[0] : null);
    const more = alerts.filter(a => a !== featured && !(L.order && a.url === L.order.url));
    $('#official').innerHTML = more.length ? `<h2>Other local alerts</h2><ul class="off">${more.map(a => `<li>${link(a.url, a.event)} · ${esc(a.sender || 'NWS')} ${esc(until(a))}</li>`).join('')}</ul>` : '';
    return L;
  }
  A.onTime = dayChanged => {
    if (!A.HERE || !M) return;
    if (dayChanged) A.onDay(Math.floor(A.T));
    if (A.S.id !== 'week') {
      renderRec();
      $('#help').innerHTML = helpTab();
      chip();
    }
  };
  function renderRisk() {
    const b = $('#risk');
    b.innerHTML = riskTab();
    b.querySelectorAll('[data-hz]').forEach(x => x.onclick = () => { OPEN = OPEN === x.dataset.hz ? null : x.dataset.hz; renderRisk(); });
    A.onDay(Math.floor(A.T));
  }
  function renderSections() {
    renderRisk();
    $('#feed').innerHTML = feedTab();
    $('#help').innerHTML = helpTab();
    $('#how').innerHTML = howTab();
  }
  const link = (u, n) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>` : esc(n);
  /* "Backed by": small citation chips (site icon + domain) that link out; secondary to the answer */
  function backed(srcs) {
    const seen = new Map();
    for (const s of srcs) { if (!s || !s[1]) continue; let h; try { h = new URL(s[1]).hostname.replace(/^www\./, ''); } catch (e) { continue; } if (!seen.has(h)) seen.set(h, s); }
    if (!seen.size) return '';
    return `<div class="backed"><span>Backed by</span>${[...seen].slice(0, 5).map(([h, s]) => `<a class="cite" href="${esc(s[1])}" target="_blank" rel="noopener" title="${esc(s[0])}"><img src="https://www.google.com/s2/favicons?domain=${esc(h)}&sz=32" alt="" width="14" height="14" loading="lazy">${esc(h)}</a>`).join('')}</div>`;
  }
  function riskTab() {
    const rank = r => r.live ? 2 : r.fc ? 1 : 0;
    const list = A.HZ.map(h => ({ h, r: M[h.k] })).sort((a, b) => rank(b.r) - rank(a.r) || b.r.pk - a.r.pk);
    const row = ({ h, r }) => {
      const source = r.fc ? (h.k === 'power' && r.fc.extra?.gust ? 'Wind forecasts' : r.fc.model) : A.S.kind === 'replay' ? 'Replay estimate' : 'Demo estimate';
      const o = OPEN === h.k;
      let det = '';
      if (o) {
        const rcpt = A.receipts(h.k, r, A.HERE.la, A.HERE.lo), w = A.why(h.k, r);
        det = `<div class="det"><div class="days">${r.days.map((p, t) => p === null
          ? `<div data-t="${t}"><b aria-label="Forecast unavailable">—</b><span>${A.dayShort(t)}</span></div>`
          : `<div data-t="${t}"><b>${pct(p)}%</b><i style="height:${Math.max(3, p * 64)}px;background:${rc(p)}"></i><span>${A.dayShort(t)}</span></div>`).join('')}</div>
        ${r.live && r.fc ? `<p class="trend">${link(r.live.url, r.live.event)} is in effect. The chart shows the weather model results separately.</p>` : `<p class="trend">${esc(trend(r))}</p>`}
        <p class="why">${esc(w.t)}</p>
        ${r.fc ? backed(rcpt.map(x => A.SRC[x.src])) : ''}
        <details class="more"><summary>Sources and details</summary><div class="in">
        ${rcpt.length ? `<ul class="rc">${rcpt.map(x => { const s = A.SRC[x.src]; return `<li><span>${esc(x.lab)}</span><span class="v">${esc(x.val)}</span><span class="s">${link(x.url || s[1], s[0])}</span></li>`; }).join('')}</ul>` : ''}
        ${w.facts.length ? `<h4>What happened</h4><ul class="rd">${w.facts.map(f => `<li><span class="when">${esc(f.d)}</span> ${esc(f.t)} · ${link(f.l.u, f.l.n)}</li>`).join('')}</ul>` : ''}
        <h4>Articles and official pages</h4><ul class="rd">${w.links.map(([n, u]) => `<li>${link(u, n)}</li>`).join('')}</ul></div></details></div>`;
      }
      return `<div class="hz"><button data-hz="${h.k}" aria-expanded="${o}">${A.emblem(h.k, 26)}<span class="hn">${hazardName(h.k)}<small>${esc(source)} · ${r.days.includes(null) ? 'Partial forecast' : r.pk === 0 ? '0% each day' : 'Peak ' + dayLong(r.pd)}</small></span><span class="hp" style="color:${rc(r.pk)}">${pct(r.pk)}%</span><span class="hb"><i style="width:${pct(r.pk)}%;background:${A.COL[h.k]}"></i><s style="left:30%"></s><s style="left:70%"></s></span></button>${det}</div>`;
    };
    const live = A.S.id === 'week';
    const top = live ? list.filter(x => x.r.fc) : list.filter(x => x.r.pk >= .12 || x.h.k === OPEN).slice(0, 5);
    if (!live && !top.length) top.push(list[0]);
    const rest = list.filter(x => !top.includes(x));
    const more = live ? 'Demo estimates' : 'Other risks';
    return top.map(row).join('') +
      (rest.length ? `<details class="more"${rest.some(x => x.h.k === OPEN) ? ' open' : ''}><summary>${more} (${rest.length})</summary><div class="in">${rest.map(row).join('')}</div></details>` : '');
  }
  function feedTab() {
    if (A.S.kind === 'replay') {
      return '<h2>Event timeline</h2>' + A.S.facts.map(f => `<div class="fi"><span class="when">${esc(f.d)} · ${link(f.l.u, f.s)}</span>${A.emblem(f.k === 'roads' ? 'power' : f.k, 18)}<h3>${esc(f.t)}</h3><p>${esc(f.b)}</p></div>`).join('');
    }
    const quakes = (A.live.quakes || []).filter(q => A.geo.dist(A.HERE.la, A.HERE.lo, q.la, q.lo) < 100).sort((a, b) => b.time - a.time);
    if (!quakes.length) return '';
    return `<details class="more"><summary>Earthquakes within 100 km this week (${quakes.length})</summary>${quakes.map(q => `<div class="fi"><span class="when">USGS · ${new Date(q.time).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}</span>${link(q.url, 'M' + q.mag.toFixed(1) + ' · ' + q.place)}</div>`).join('')}</details>`;
  }
  function helpTab() {
    const L = A.level(M), h = L.h && A.HN[L.h];
    const replay = A.S.kind === 'replay';
    const nws = `https://forecast.weather.gov/MapClick.php?lat=${A.HERE.la.toFixed(4)}&lon=${A.HERE.lo.toFixed(4)}`;
    const roads = [...new Set(A.S.ev.filter(e => A.gain(e, A.HERE.la, A.HERE.lo, Math.min(6, Math.floor(A.T))) > .02 || A.geo.dist(A.HERE.la, A.HERE.lo, ...A.evAt(e, 0)) < 250).flatMap(e => e.roads || []))];
    return `<div class="sos"><div><b>911</b>Life-threatening emergency</div><div><b>211</b>Shelter, food and local help</div></div>
    ${L.order ? `<h4>${replay ? 'Order in this replay' : 'Official order'}</h4><p>${link(L.order.url, L.order.title)} · ${esc(L.order.by)}</p>` : ''}
    ${L.alert && !h ? `<h4>Local alert</h4><p>${link(L.alert.url, L.alert.event)}</p>` : ''}
    ${h && !L.order ? `<h4>${esc(L.alert?.event || hazardName(h.k))}</h4><ul class="act">${ACT[h.k].map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
    ${roads.length && replay ? `<h4>Road closures during this event</h4><ul class="act">${roads.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    <h4>Find local help</h4>
    ${[['Red Cross open shelters', 'https://www.redcross.org/get-help/disaster-relief-and-recovery-services/find-an-open-shelter.html'], ['211 local help', 'https://www.211.org'], ['State traffic and road conditions', 'https://www.fhwa.dot.gov/trafficinfo/'], ['NWS forecast for this spot', nws], ['Ready.gov plans and checklists', 'https://www.ready.gov'], ['FEMA disaster assistance', 'https://www.disasterassistance.gov'], ['AirNow air quality', 'https://www.airnow.gov']].map(([n, u]) => `<div class="hl">${link(u, n)}</div>`).join('')}`;
  }
  function howTab() {
    return `<div class="how">
    <p>For each day, Argus counts how many forecast runs meet a weather threshold. If 16 of 64 runs reach 100°F, the heat row shows 25%. These percentages describe weather conditions. They don’t predict damage, wildfires, floods or power outages.</p>
    <div class="thr"><div style="background:var(--stay)"><b>Stay</b>No Prepare or Evacuate trigger</div><div style="background:var(--prep)"><b>Prepare</b>A relevant advisory, watch or warning, or a score of 30% or more</div><div style="background:var(--evac)"><b>Evacuate</b>Only when an official order covers your address</div></div>
    <p>National Weather Service alerts can change the recommendation without changing the forecast percentages. Always follow official orders.</p>
    <h4>Where the numbers come from</h4>
    <p>Open-Meteo supplies Google WeatherNext 2 and ECMWF IFS forecasts. Open a forecast row to see the threshold and the number of runs that met it on the peak day.</p>
    <p>Demo estimates use a background model. Recent USGS earthquake reports can raise the shaking estimate. Replay estimates use historical scenarios. Neither type of estimate is an official forecast.</p>
    <h4>About Argus</h4><p>Built for Claude x Tavily Build Day 2026. Follow official orders.</p>
    <h4>Location privacy</h4><p>Argus sends searches to OpenStreetMap to find the location. It uses the location to request forecasts, alerts and local reports.</p></div>`;
  }
  function renderAll() {
    M = A.model(A.HERE.la, A.HERE.lo);
    const L = renderRec();
    if (!OPEN && L.h && (A.S.id !== 'week' || M[L.h].fc)) OPEN = L.h;
    A.drawPins();
    $('#loc').textContent = A.S.id === 'week' ? 'Hazards near ' + A.HERE.label.replace(/^Near /, '') : A.HERE.label;
    $('#week-h').textContent = A.S.kind === 'replay' ? '7-day replay' : 'The next 7 days';
    let intro = 'Select a hazard to see the daily estimates.';
    if (A.S.id === 'week') {
      if (A.fc === undefined) intro = 'Checking the local forecast…';
      else if (!Object.values(M).some(r => r.fc)) intro = 'Live forecasts are unavailable for this location.';
      else intro = 'Each percentage shows the share of forecast runs that meet a weather threshold.';
    }
    $('#week-h + .lede').textContent = intro;
    chip();
    renderSections();
  }
  A.rerender = () => { if (A.HERE) renderAll(); };
  A.onDay = d => { document.querySelectorAll('.days [data-t]').forEach(x => x.classList.toggle('on', +x.dataset.t === d)); };
  let alertTimer;
  async function checkAlerts(place) {
    const alerts = await A.pointAlerts(place.la, place.lo);
    if (A.HERE !== place) return;
    A.live.point = alerts;
    A.live.checked = new Date();
    renderAll();
    const next = Math.min(Date.now() + 300000, ...A.activeAlerts().filter(a => a.ends).map(a => Date.parse(a.ends)));
    alertTimer = setTimeout(() => {
      if (A.HERE !== place || A.S.id !== 'week') return;
      if (alerts?.length !== A.activeAlerts().length) renderAll();
      checkAlerts(place);
    }, Math.max(1000, next - Date.now()));
  }
  A.setPlace = function (la, lo, label, k, example = false) {
    clearTimeout(alertTimer);
    A.playing = false;
    A.setT(0, false);
    const place = { la, lo, label, example };
    A.HERE = place;
    if (document.querySelector('.app')?.dataset.view === 'now') A.view('now');
    OPEN = null;
    A.live.point = undefined;
    document.dispatchEvent(new CustomEvent('argus:place', { detail: { ...place, scenario: A.S.id } }));
    renderAll();
    if (k !== 'stay') A.fly(la, lo, k || 32);
    if (A.S.id === 'week') return checkAlerts(place);
  };
  A.onPick = (la, lo, label, isEv) => { const n = nearest(la, lo); A.setPlace(la, lo, label ? label + ' area' : (n.d < 25 ? 'Near ' : '') + (n.d < 60 ? n.c.n + ', ' + n.c.s : 'Map point'), 'stay'); };
  let tt; A.toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2800); };

  /* ---------- search ---------- */
  const q = $('#q'), sug = $('#sug'); let SI = -1, SL = [];
  function showSug() {
    const v = q.value.trim().toLowerCase(); if (v.length < 2) { sug.hidden = true; return; }
    SL = CITIES.filter(c => c.key.startsWith(v) || c.n.toLowerCase().includes(v)).slice(0, 6); SI = -1;
    if (!SL.length) { sug.hidden = true; return; }
    sug.innerHTML = SL.map((c, i) => `<li role="option" id="s${i}" aria-selected="false">${esc(c.n)}, ${c.s}</li>`).join(''); sug.hidden = false;
    SL.forEach((c, i) => $('#s' + i).onmousedown = ev => { ev.preventDefault(); pick(c); });
  }
  function pick(c) { q.value = c.n + ', ' + c.s; sug.hidden = true; A.setPlace(c.la, c.lo, c.n + ', ' + c.s); }
  q.addEventListener('input', showSug);
  q.addEventListener('blur', () => setTimeout(() => sug.hidden = true, 100));
  q.addEventListener('keydown', e => { if (sug.hidden) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); SI = (SI + (e.key === 'ArrowDown' ? 1 : -1) + SL.length) % SL.length; SL.forEach((_, i) => $('#s' + i).setAttribute('aria-selected', i === SI)); } else if (e.key === 'Enter' && SI >= 0) { e.preventDefault(); pick(SL[SI]); } else if (e.key === 'Escape') sug.hidden = true; });
  $('#f').addEventListener('submit', async e => {
    e.preventDefault(); sug.hidden = true; const v = q.value.trim(); if (!v) { q.focus(); return; }
    const m = v.match(/^\s*(-?\d+(\.\d+)?)\s*,\s*(-?\d+(\.\d+)?)\s*$/);
    if (m) { const la = +m[1], lo = +m[3]; return A.inUS(la, lo) ? A.setPlace(la, lo, 'Coordinates') : A.toast('Those coordinates are outside the US.'); }
    const g = await A.geocode(v);
    if (g) return A.inUS(g.la, g.lo) ? A.setPlace(g.la, g.lo, g.label) : A.toast('Argus covers the United States only.');
    const c = findCity(v); if (c) return A.setPlace(c.la, c.lo, c.n + ', ' + c.s);
    A.toast('Couldn’t find that. Try a US city, like “Irvine, CA”.');
  });

  /* ---------- scenarios, chip, timeline ---------- */
  function renderSeg() {
    const what = { predict: 'Simulated hurricane: watch Argus forecast it', week: 'Live alerts for today', airport: 'Wildfire, Orange County, Sept 2024', milton: 'Hurricane, Florida, Oct 2024', ridge: 'Earthquakes, Kern County, July 2019' };
    $('#seg').innerHTML = A.SC.map(s => `<button aria-pressed="${s === A.S}" data-s="${s.id}"><b>${s.kind === 'replay' ? esc(s.n) : 'Today'}</b><span>${esc(what[s.id] || '')}</span></button>`).join('');
    const pm = $('#pastm'), ps = $('#pasts');
    $('#seg').querySelectorAll('button').forEach(b => b.onclick = () => { if (pm) pm.open = false; setScenario(b.dataset.s); });
    if (ps) ps.textContent = A.S.sim ? 'Demo: ' + A.S.n : A.S.kind === 'replay' ? 'Replay: ' + A.S.n : 'Past disasters';
    const pe = $('#people'); if (pe) pe.hidden = !!A.S.sim;
    if (pm) pm.classList.toggle('on', A.S.kind === 'replay');
  }
  let livePlace;
  function setScenario(id) {
    if (A.S.id === 'week') livePlace = A.HERE;
    if (document.querySelector('.app')?.dataset.view !== 'map') A.view('now');
    A.S = A.SC.find(s => s.id === id); renderSeg();
    $('#banner').hidden = !A.S.banner; $('#banner').innerHTML = A.S.banner ? `<span>${esc(A.S.banner)}</span> <button type="button" class="back">Back to today</button>` : '';
    if (A.S.banner) $('#banner .back').onclick = () => setScenario('week');
    A.T = 0; A.drawScenario(); A.drawLive(); A.drawTLDays();
    const replay = A.S.kind === 'replay';
    const c = replay || !livePlace ? findCity(A.S.start) : livePlace;
    const label = c.label || A.S.start;
    q.value = c.example ? '' : label;
    A.setPlace(c.la, c.lo, label, replay ? A.S.zoom * 4 : 32, c.example);
    if (replay && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      A.playing = true;
      A.drawTL();
    }
    if (A.S.id === 'milton') A.fly(26.5, -86, innerWidth > 760 ? 2.6 : 2);
    if (A.S.id === 'predict') A.fly(26, -91, innerWidth > 760 ? 2.4 : 1.8);
  }
  function chip() {
    const c = $('#chip');
    if (A.S.kind === 'replay') c.textContent = (A.S.sim ? 'Simulated storm, not real · ' : 'Replay · ') + dayDate(Math.floor(A.T)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    else if (A.S.id === 'week') {
      const status = A.live.point === undefined ? 'Checking alerts…' : A.live.point === null ? 'NWS alerts unavailable' : 'Alerts checked ' + A.live.checked.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      c.textContent = (A.HERE?.example ? 'Example city · ' : '') + status;
    }
  }
  const play = $('#play');
  A.drawTLDays = () => {
    $('#tld').innerHTML = [...Array(7)].map((_, t) => `<button type="button" data-t="${t}">${A.dayShort(t)}</button>`).join('');
    $('#tld').querySelectorAll('button').forEach(b => b.onclick = () => {
      A.playing = false;
      A.setT(+b.dataset.t);
    });
    A.drawTL();
  };
  A.drawTL = (dayChanged = true) => {
    $('#tlf').style.width = (A.T / 6 * 100) + '%';
    const label = A.playing ? 'Pause' : 'Play';
    if (!dayChanged && play.textContent === label) return;
    play.textContent = label;
    play.setAttribute('aria-label', label + (A.S.kind === 'replay' ? ' replay' : ' forecast'));
    const day = Math.floor(A.T);
    document.querySelectorAll('#tld button').forEach(b => {
      const selected = +b.dataset.t === day;
      b.classList.toggle('on', selected);
      b.setAttribute('aria-pressed', selected);
    });
  };
  play.onclick = () => {
    A.playing = !A.playing;
    if (A.playing && A.T === 6) A.setT(0);
    else A.drawTL();
  };
  if ($('#leg')) $('#leg').innerHTML = '<b>Impact</b>' + A.legend();
  if ($('#zme')) $('#zme').onclick = () => {
    if (!navigator.geolocation) return A.toast('This browser can’t share a location. Type an address instead.');
    A.toast('Asking for your location…');
    navigator.geolocation.getCurrentPosition(p => {
      const la = p.coords.latitude, lo = p.coords.longitude;
      if (!A.inUS(la, lo)) return A.toast('That location is outside the US. Argus covers the United States only.');
      const n = nearest(la, lo), label = n.d < 40 ? n.c.n + ', ' + n.c.s : 'Map point';
      q.value = label === 'Map point' ? 'Your location' : label; A.setPlace(la, lo, label, 128);
    }, () => A.toast('Location not shared. Type an address instead.'), { timeout: 10000, maximumAge: 600000 });
  };
  $('#zin').onclick = () => A.zoomBy(1.6); $('#zout').onclick = () => A.zoomBy(1 / 1.6); $('#zus').onclick = () => A.zoomUS();

  /* ---------- views: one section at a time in the middle column ---------- */
  A.view = v => {
    const app = $('.app'); if (!app) return;
    app.dataset.view = v;
    document.querySelectorAll('[data-go]').forEach(b => b.setAttribute('aria-current', b.dataset.go === v ? 'page' : 'false'));
    const m = $('#main'); if (m && v !== 'map') m.scrollTop = 0;
    if (v !== 'map' && innerWidth <= 1180) scrollTo(0, 0);
  };
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => A.view(b.dataset.go));
  document.addEventListener('click', e => { const d = $('#pastm'); if (d && d.open && !d.contains(e.target)) d.open = false; });
  document.addEventListener('keydown', e => { const d = $('#pastm'); if (e.key === 'Escape' && d && d.open) { d.open = false; d.querySelector('summary').focus(); } });
  A.view('now');

  /* ---------- boot ---------- */
  A.S = A.SC[0];
  renderSeg(); chip(); A.drawTLDays();
  fetch('data/geo.json').then(r => r.json()).then(geo => {
    A.mapInit(geo);
    if (!A.HERE) {
      const c = findCity(A.S.start);
      A.setPlace(c.la, c.lo, A.S.start, 'stay', true);
    }
    A.fly(A.HERE.la, A.HERE.lo, 32, true);
    A.loadLive().then(() => {
      A.drawLive();
      if (A.S.id === 'week') renderAll();
    });
  });
})();
