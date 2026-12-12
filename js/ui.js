/* Argus page: verdict, official sources, 7-day outlook, help, feed, search, timeline. Owner: Frontend track. */
window.A = window.A || {};
(function () {
  const $ = s => document.querySelector(s);
  A.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = A.esc, pct = p => Math.round(p * 100), mi = km => (km * .621).toFixed(km < 16 ? 1 : 0);
  const compass = b => ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(b / 45) % 8];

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
  const WEAR = {
    fire: 'long sleeves and pants in cotton or wool, sturdy shoes, an N95 mask and eye protection', smoke: 'an N95 mask if you go outside', storm: 'closed-toe shoes and rain gear, with a flashlight on you', severe: 'shoes on, and a helmet if you have one, when you shelter',
    flood: 'boots, and never wade into moving water', heat: 'loose, light-colored clothes, a hat and sunscreen', winter: 'warm layers, a hat, gloves and waterproof boots', quake: 'shoes by the bed for broken glass, and gloves for cleanup', power: 'layers if it’s cold, and a headlamp'
  };
  const rc = p => p >= .7 ? 'var(--evac)' : p >= .3 ? 'var(--prep)' : 'var(--stay)';
  function trend(r) {
    const d = r.days, pd = r.pd, pk = r.pk;
    if (pk < .12) return 'Low all week.';
    let after = -1; for (let t = pd + 1; t < 7; t++) if (d[t] < .15) { after = t; break; }
    const above = d.filter(x => x >= .3).length;
    let s = `Peaks ${dayLong(pd)} at ${pct(pk)}%`;
    if (after > 0) s += `, then drops to ${pct(d[after])}% by ${dayLong(after)}`;
    s += '.';
    if (above > 0 && above <= 2 && after > 0) s += ' A short spike, not a week-long threat.';
    else if (above >= 5) s += ' This one lasts most of the week.';
    return s;
  }
  const asOf = () => A.S.kind === 'replay' ? 'as of ' + dayDate(0).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'as of ' + new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' today';

  function renderRec() {
    const L = A.level(M), h = L.h && A.HN[L.h], r = h && M[h.k];
    const T = { stay: 'Stay', prep: 'Prepare', evac: 'Evacuate' }[L.lv];
    const head = L.lv === 'stay' ? 'No major risk in the next 7 days' : `${h.n} ${pct(r.pk)}% ${dayLong(r.pd)}`;
    const o = L.order; orderKey = o ? o.title : '';
    const sub = L.lv === 'evac' ? `<b>${esc(o.by)}: ${esc(o.title)}</b> (${esc(o.when)}). ${link(o.url, 'Read the official order')}` : `<b>${esc(head)}.</b> ` + (L.lv === 'prep' ? 'Get ready now so you can act fast. Argus shows Evacuate only when officials order it.' : 'Keep alerts on. Argus re-checks every hour.');
    const why = L.lv === 'evac' ? 'An official order covers this address.' : L.lv === 'prep' ? 'Argus’s own forecast tops out here. Only an official order turns this into Evacuate.' : 'Nothing in the forecast reaches 30% here this week.';
    $('#rec').innerHTML = `<div class="rec ${L.lv}"><div class="rec-l"><p class="lv">For the next 7 days</p><div class="rec-v"><h1 class="verdict">${T}</h1><span class="rec-m" aria-hidden="true">${A.mascot(L.lv, 72)}</span></div></div><div class="rec-r"><p class="rec-sub">${sub}</p><p class="rec-why">${why}</p></div></div>`;
    renderOfficial(L);
    $('#mas').innerHTML = A.mascot(L.lv, 50);
    return L;
  }
  /* Official sources: orders and alerts that cover this spot. Sits beside What people are saying (#people). */
  function renderOfficial(L) {
    const el = $('#official'); if (!el) return;
    const S = A.S, items = [], H = A.HERE;
    if (L.order) items.push(`<li class="off-o"><span class="when">${esc(L.order.when)}</span> <span class="src">${esc(L.order.by)}</span><b>${esc(L.order.title)}</b> ${link(L.order.url, 'Official order')}</li>`);
    if (S.kind === 'replay') {
      const nx = A.nextOrder(H.la, H.lo, A.T || 0);
      if (!L.order && nx) items.push(`<li><span class="when">${esc(nx.when)}</span> <span class="src">${esc(nx.by)}</span>Not yet ordered at this time in the replay. ${link(nx.url, 'Order')}</li>`);
      if (!L.order && !nx) items.push(`<li>No evacuation order covered this spot during the replay.</li>`);
    } else {
      const pts = (A.live && A.live.point) || [];
      for (const a of pts.slice(0, 4)) if (!(L.order && L.order.url === a.url)) items.push(`<li><span class="when">${a.sent ? new Date(a.sent).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span> <span class="src">${esc(a.sender || 'NWS')}</span><b>${esc(a.event)}</b> ${link(a.url, 'NWS alert')}</li>`);
      if (!pts.length) items.push(`<li>${A.live && A.live.ok ? 'No active NWS alerts or evacuation orders for this spot.' : 'Couldn’t reach the National Weather Service just now. Argus will keep trying.'}</li>`);
    }
    el.innerHTML = `<h2>Official sources</h2><p class="lede">Orders and alerts from counties, the National Weather Service and USGS that cover this spot.</p><ul class="off">${items.join('')}</ul>`;
  }
  let orderKey = '';
  A.onTime = () => { if (!A.HERE || !M) return; const o = A.orderAt(A.HERE.la, A.HERE.lo, A.T || 0), k = o ? o.title : ''; if (k !== orderKey) { orderKey = k; renderRec(); } };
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
    const list = A.HZ.map(h => ({ h, r: M[h.k] })).sort((a, b) => b.r.pk - a.r.pk);
    const row = ({ h, r }) => {
      const o = OPEN === h.k;
      let det = '';
      if (o) {
        const a = A.agree(r), rcpt = A.receipts(h.k, r, A.HERE.la, A.HERE.lo), w = A.why(h.k, r, A.HERE.la, A.HERE.lo);
        det = `<div class="det"><div class="days">${r.days.map((p, t) => `<div data-t="${t}"><b>${pct(p)}%</b><i style="height:${Math.max(3, p * 64)}px;background:${rc(p)}"></i><span>${A.dayShort(t)}</span></div>`).join('')}</div>
        <p class="trend">${esc(trend(r))}</p>
        ${backed(rcpt.map(x => A.SRC[x.src]).concat(w.links))}
        <details class="more"><summary>Read more: why, and where this comes from</summary><div class="in">
        <p class="sm"><b class="ink">${a.fc ? `${a.n} of ${a.of} ${esc(a.model)} runs show it on ${esc(A.dayShort(r.fc.pd))}.` : `${a.n} of 5 forecast models agree.`}</b> Range ${a.lo}–${a.hi}%.</p>
        <h4>Why ${r.pk < .15 ? 'so low' : 'this score'}</h4><p class="why">${esc(w.t)}</p>
        <h4>The evidence <span class="tag">${asOf()} · ${A.S.kind === 'replay' ? 'modeled values' : 'estimated values'}</span></h4>
        <ul class="rc">${rcpt.map(x => { const s = A.SRC[x.src]; return `<li><span>${esc(x.lab)}${x.live ? ' <span class="tag live">live</span>' : ''}</span><span class="v">${esc(x.val)}</span><span class="s">${link(s[1], s[0])}<i class="wt" style="width:${Math.round(x.w * 44)}px;background:${A.COL[h.k]}"></i></span></li>`; }).join('')}</ul>
        ${w.facts.length ? `<h4>What happened</h4><ul class="rd">${w.facts.map(f => `<li><span class="when">${esc(f.d)}</span> ${esc(f.t)} · ${link(f.l.u, f.l.n)}</li>`).join('')}</ul>` : ''}
        <h4>Articles and official pages</h4><ul class="rd">${w.links.map(([n, u]) => `<li>${link(u, n)}</li>`).join('')}</ul></div></details></div>`;
      }
      return `<div class="hz"><button data-hz="${h.k}" aria-expanded="${o}">${A.emblem(h.k, 26)}<span class="hn">${h.n}<small>${r.pk < .12 ? 'Low all week' : 'Peaks ' + dayLong(r.pd)}</small></span><span class="hp" style="color:${rc(r.pk)}">${pct(r.pk)}%</span><span class="hb"><i style="width:${pct(r.pk)}%;background:${A.COL[h.k]}"></i><s style="left:30%"></s><s style="left:70%"></s></span></button>${det}</div>`;
    };
    const top = list.filter(x => x.r.pk >= .12 || x.h.k === OPEN).slice(0, 3), rest = list.filter(x => !top.includes(x));
    return (top.length ? top : list.slice(0, 1)).map(row).join('') +
      (rest.length ? `<details class="more"${rest.some(x => x.h.k === OPEN) ? ' open' : ''}><summary>${top.length ? 'Other risks (' + rest.length + ', all low)' : 'All risks'}</summary><div class="in">${rest.map(row).join('')}</div></details>` : '');
  }
  function feedTab() {
    const S = A.S, out = [];
    if (S.kind === 'replay') out.push(S.sim ? '<p class="sm">A simulated storm, day by day. Links explain how real hurricane forecasts work.</p>' : `<p class="sm">What happened, in order, from ${new Set(S.facts.map(f => f.s)).size} sources. Every item links to its source.</p>`, ...S.facts.map(f => `<div class="fi"><span class="when">${esc(f.d)}</span> <span class="src">${esc(f.s)}</span>${A.emblem(f.k === 'roads' ? 'power' : f.k, 18)}<h3>${esc(f.t)}</h3><p>${esc(f.b)}</p><div class="lk">${link(f.l.u, 'Source: ' + f.l.n)}</div></div>`));
    else {
      const pts = A.live.point, qs = (A.live.quakes || []).filter(q => A.geo.dist(A.HERE.la, A.HERE.lo, q.la, q.lo) < 300).sort((a, b) => b.time - a.time).slice(0, 4);
      if (A.live.ok) {
        out.push(`<p class="sm">Live from the National Weather Service and USGS, checked ${A.live.at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}.</p>`);
        if (pts && pts.length) out.push(...pts.map(a => `<div class="fi"><span class="tag live">live</span> <span class="when">${new Date(a.sent).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> <span class="src">${esc(a.sender || 'NWS')}</span><h3>${esc(a.event)}</h3><p>${esc(a.headline || '')}</p>${a.ends ? `<div class="lk">Until ${new Date(a.ends).toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</div>` : ''}</div>`));
        else out.push(`<div class="fi"><span class="tag live">live</span> <span class="src">NWS</span><h3>No active weather alerts for this spot</h3><p>That’s accurate right now. Argus re-checks every few minutes.</p></div>`);
        out.push(...qs.map(q => `<div class="fi"><span class="tag live">live</span> <span class="when">${new Date(q.time).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> <span class="src">USGS</span><h3>M${q.mag.toFixed(1)} earthquake, ${esc(q.place)}</h3><div class="lk">${link(q.url, 'USGS event page')}</div></div>`));
      } else out.push(`<p class="sm">Couldn’t reach the National Weather Service or USGS from here. Argus shows only real alerts, so nothing is listed until they load.</p>`);
      const seen = new Set();
      for (const h of A.HZ) { const r = M[h.k]; if (!r.ev || r.pk < .2 || seen.has(r.ev)) continue; seen.add(r.ev); const e = r.ev;
        out.push(`<div class="fi"><span class="tag">sample</span> <span class="src">NWS</span>${A.emblem(e.k, 18)}<h3>${esc(e.n)}: ${esc(h.n.toLowerCase())} ${pct(r.pk)}% ${dayLong(r.pd)}</h3><p>${esc(trend(r))}</p></div>`);
        for (const rd of e.roads || []) out.push(`<div class="fi"><span class="tag">sample</span> <span class="src">State DOT</span>${A.emblem('power', 18)}<h3>Roads: ${esc(rd)}</h3></div>`); }
    }
    return out.join('');
  }
  function makeHelp(L) {
    const top = L.h || 'flood', r = M[top];
    const type = { fire: 'Evacuation center', smoke: 'Clean-air center', storm: 'Evacuation shelter', flood: 'Evacuation shelter', heat: 'Cooling center', winter: 'Warming center', severe: 'Storm shelter', quake: 'Disaster aid station', power: 'Charging station' }[top];
    const away = r.ev ? A.geo.bear(...A.evAt(r.ev, r.pd), A.HERE.la, A.HERE.lo) : 45;
    A.HELP = [['community center', 3.4, 0], ['high school gym', 6.1, -35], ['public library', 9.8, 30]].map(([w, km, db], j) => { const p = A.geo.dest(A.HERE.la, A.HERE.lo, km, away + db); return { la: p[0], lo: p[1], km, name: type + ' at a ' + w, short: j === 0 ? type : '' }; });
    return { type, away, top };
  }
  function helpTab() {
    const L = A.level(M), hp = makeHelp(L), h = L.h && A.HN[L.h], ev = h && M[h.k].ev;
    const nws = `https://forecast.weather.gov/MapClick.php?lat=${A.HERE.la.toFixed(4)}&lon=${A.HERE.lo.toFixed(4)}`;
    const gm = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q + ' near ' + A.HERE.la.toFixed(4) + ',' + A.HERE.lo.toFixed(4))}`;
    const roads = [...new Set(A.S.ev.filter(e => A.gain(e, A.HERE.la, A.HERE.lo, Math.min(6, Math.floor(A.T))) > .02 || A.geo.dist(A.HERE.la, A.HERE.lo, ...A.evAt(e, 0)) < 250).flatMap(e => e.roads || []))];
    return `<div class="sos"><div><b>911</b>Life-threatening emergency</div><div><b>211</b>Shelter, food and local help</div></div>
    ${h ? `<h4>Do this now: ${esc(h.n.toLowerCase())}</h4><ul class="act">${ACT[h.k].map(a => `<li>${a}</li>`).join('')}</ul><p class="trend"><b>Wear:</b> ${WEAR[h.k]}.</p>` : '<p class="trend">Nothing urgent. A good week to check your go-bag and sign up for county alerts.</p>'}
    ${L.lv !== 'stay' && ev ? `<h4>Where to go</h4><p class="trend">Head <b>${compass(hp.away)}</b>, ${esc(ev.dest || 'away from the hazard')}. Follow official routes if they differ.</p>` : ''}
    ${roads.length ? `<h4>Road closures</h4><ul class="act">${roads.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p class="sm">${A.S.kind === 'replay' ? 'From news and Caltrans/FHP reports at the time.' : 'Sample. Live closures: '}${A.S.kind === 'replay' ? '' : link('https://www.fhwa.dot.gov/trafficinfo/', 'state 511 traffic sites')}</p>` : ''}
    <h4>Nearby help</h4>
    ${A.HELP.map(s => `<div class="hl"><div><h3>${esc(s.name)}</h3><p>${mi(s.km)} mi ${compass(A.geo.bear(A.HERE.la, A.HERE.lo, s.la, s.lo))} · sample location</p></div>${link(gm(hp.type), 'Directions')}</div>`).join('')}
    <h4>Official sources</h4>
    ${[['Red Cross open shelters', 'https://www.redcross.org/get-help/disaster-relief-and-recovery-services/find-an-open-shelter.html'], ['211: local help', 'https://www.211.org'], ['NWS forecast for this spot', nws], ['Ready.gov plans and checklists', 'https://www.ready.gov'], ['FEMA disaster assistance', 'https://www.disasterassistance.gov'], ['AirNow air quality', 'https://www.airnow.gov']].map(([n, u]) => `<div class="hl"><div><h3>${n}</h3></div>${link(u, 'Open')}</div>`).join('')}`;
  }
  function howTab() {
    return `<div class="how">
    <p>For each hazard, Argus estimates the chance of a significant impact at your spot for each of the next 7 days. It blends long-term risk for the area with forecasts, active alerts and sensor data, then checks how many forecast models agree.</p>
    <div class="thr"><div style="background:var(--stay)"><b>Stay</b>All risks under 30%</div><div style="background:var(--prep)"><b>Prepare</b>Any risk 30%+</div><div style="background:var(--evac)"><b>Evacuate</b>Only when an official order covers your address</div></div>
    <p>Argus’s own scores top out at Prepare. Evacuate appears only when a county order or an NWS “Evacuation Immediate” alert covers the address, with a link to it. Argus never overrides official orders.</p>
    <h4>Why not Apple or Google Maps?</h4>
    <table class="cmp"><tr><th></th><th>Maps app</th><th>Argus</th></tr><tr><td>Shows</td><td>A warning banner</td><td>% chance per hazard, per day</td></tr><tr><td>Why</td><td>Not shown</td><td>Every input, source and time</td></tr><tr><td>Confidence</td><td>Not shown</td><td>Model agreement and range</td></tr><tr><td>Duration</td><td>Watch or warning</td><td>When it peaks and ends</td></tr><tr><td>Next step</td><td>Link out</td><td>Stay, Prepare or Evacuate, plus help</td></tr></table>
    <h4>What’s real here</h4>
    <p>Right now uses Google DeepMind’s WeatherNext 2 AI forecast (64 runs, via Open-Meteo)${A.fc ? ' (connected)' : ''}: the chance for wind, fire weather, heavy rain, heat and snow is the share of runs that cross a danger line at your spot (gusts and fire-weather humidity come from ECMWF’s 51-run ensemble). It adds real NWS alerts and USGS earthquakes${A.live.ok ? ' (connected)' : ' (not reachable at the moment)'} and each area’s normal background risk. Nothing is invented. Past disasters replay real events with real facts and links; their day-by-day percentages are modeled.</p>
    <h4>Limits</h4><p>Outage and road-closure maps mostly can’t be read as data, so those come from news and agency reports that may be hours old. Earthquakes can’t be predicted; Argus shows background and aftershock risk only.</p>
    <h4>Privacy</h4><p>Your address isn’t stored. ${A.live.ok ? 'It goes once to the OpenStreetMap geocoder to find the spot.' : 'In this preview it never leaves your device.'}</p></div>`;
  }
  function renderAll() {
    M = A.model(A.HERE.la, A.HERE.lo);
    const L = renderRec();
    if (!OPEN || M[OPEN].pk < .1) OPEN = L.h || null;
    makeHelp(L); A.drawPins();
    $('#loc').innerHTML = `<b>${esc(A.HERE.label)}</b> <span>${A.HERE.la.toFixed(3)}, ${A.HERE.lo.toFixed(3)} · not stored</span>`;
    renderSections();
  }
  A.rerender = () => { if (A.HERE) renderAll(); };
  A.onDay = d => { document.querySelectorAll('.days [data-t]').forEach(x => x.classList.toggle('on', +x.dataset.t === d)); };
  A.setPlace = async function (la, lo, label, k) {
    A.HERE = { la, lo, label }; OPEN = null; renderAll(); if (k !== 'stay') A.fly(la, lo, k || 32);
    document.dispatchEvent(new CustomEvent('argus:place', { detail: { la, lo, label, scenario: A.S && A.S.id } }));
    if (A.S.id === 'week' && A.live.ok !== false) { await A.pointAlerts(la, lo); if (A.HERE.la === la && A.HERE.lo === lo) renderAll(); }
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
    e.preventDefault(); sug.hidden = true; const v = q.value.trim(); if (!v) return;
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
  function setScenario(id) {
    A.S = A.SC.find(s => s.id === id); renderSeg(); chip();
    $('#banner').hidden = !A.S.banner; $('#banner').innerHTML = A.S.banner ? `<span>${esc(A.S.banner)}</span> <button type="button" class="back">Back to today</button>` : '';
    if (A.S.banner) $('#banner .back').onclick = () => setScenario('week');
    A.T = 0; A.drawScenario(); A.drawLive(); A.drawTLDays();
    const c = findCity(A.S.start); q.value = A.S.start; A.setPlace(c.la, c.lo, A.S.start, A.S.kind === 'replay' ? A.S.zoom * 4 : 'stay'); if (A.S.kind !== 'replay') A.zoomUS();
    if (A.S.id === 'milton') A.fly(26.5, -86, innerWidth > 760 ? 2.6 : 2);
    if (A.S.id === 'predict') { A.playing = false; A.fly(26, -91, innerWidth > 760 ? 2.4 : 1.8); }
  }
  function chip() {
    const c = $('#chip');
    if (A.S.sim) c.innerHTML = '<span class="dot" style="background:#7a5cff"></span>Simulated storm · not real · odds from simulated forecast runs';
    else if (A.S.kind === 'replay') c.innerHTML = '<span class="dot" style="background:#ffb21e"></span>Past disaster replay · real events, modeled percentages';
    else if (A.live.ok) c.innerHTML = `<span class="dot" style="background:#2bd49a"></span>Live: ${(A.live.alerts || []).length} NWS alerts, ${(A.live.quakes || []).length} quakes this week`;
    else if (A.live.ok === false) c.innerHTML = '<span class="dot" style="background:#ffb21e"></span>Live alerts unreachable right now';
    else c.innerHTML = '<span class="dot"></span>Connecting to NWS and USGS…';
  }
  A.drawTLDays = () => { $('#tld').innerHTML = [...Array(7)].map((_, t) => `<button data-t="${t}">${A.dayShort(t)}</button>`).join(''); $('#tld').querySelectorAll('button').forEach(b => b.onclick = () => { A.playing = false; $('#play').textContent = 'Play'; $('#play').setAttribute('aria-label', 'Play'); A.setT(+b.dataset.t); }); A.drawTL(); };
  A.drawTL = () => { A.onTime && A.onTime(); const d = Math.floor(A.T); $('#tlf').style.width = (A.T / 7 * 100) + '%'; document.querySelectorAll('#tld button').forEach(b => b.classList.toggle('on', +b.dataset.t === d)); };
  $('#play').onclick = () => { A.playing = !A.playing; $('#play').textContent = A.playing ? 'Pause' : 'Play'; $('#play').setAttribute('aria-label', A.playing ? 'Pause' : 'Play'); };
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
  if (!A.playing) $('#play').textContent = 'Play';
  fetch('data/geo.json').then(r => r.json()).then(geo => {
    A.mapInit(geo);
    const c = findCity(A.S.start); q.value = A.S.start; A.setPlace(c.la, c.lo, A.S.start, 'stay'); /* start on the whole US */
    A.loadLive().then(ok => { chip(); A.drawLive(); if (ok && A.HERE && A.S.id === 'week') { A.pointAlerts(A.HERE.la, A.HERE.lo).then(() => renderAll()); } });
  });
})();
