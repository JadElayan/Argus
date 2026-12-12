/* Argus self-running demo for the submission video. Open demo.html, full screen the browser, start recording.
   Plays: intro (mascot + logo) -> map expands -> Hurricane Milton forms in the Gulf -> verdict Prepare, then Evacuate
   after the official order -> 7-day outlook and its sources -> official sources and what people say -> what to do -> outro.
   Press R to restart, P to pause. Add ?wait=1 to start on a click instead of after 2 seconds. Owner: demo thread. */
(function () {
  const $ = s => document.querySelector(s);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let paused = false; const SPD = +(new URLSearchParams(location.search).get('speed') || 1);
  const css = `
body.demo{cursor:none}
body.demo .skip,body.demo #toast{display:none}
#dm-cap{position:fixed;left:50%;bottom:34px;transform:translate(-50%,20px);z-index:4000;background:rgba(11,12,14,.9);color:#fff;font:500 22px/1.3 Outfit,system-ui,sans-serif;padding:14px 26px;border-radius:16px;opacity:0;transition:opacity .45s,transform .45s;max-width:min(900px,92vw);text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.25);letter-spacing:-.01em}
#dm-cap.on{opacity:1;transform:translate(-50%,0)}
#dm-cap small{display:block;font-size:15px;opacity:.7;font-weight:400;margin-top:2px}
.dm-hi{position:relative;z-index:3;border-radius:16px;box-shadow:0 0 0 4px #3d7bff,0 0 0 12px rgba(61,123,255,.18),0 20px 50px rgba(31,45,230,.18)!important;transition:box-shadow .5s}
.dm-dim main>section:not(.dm-keep),.dm-dim footer{opacity:.35;transition:opacity .5s}
main>section,footer{transition:opacity .5s}
.mapcard.dm-full{position:fixed!important;inset:auto;z-index:3000;border-radius:0!important;margin:0;transition:top .9s cubic-bezier(.65,0,.35,1),left .9s cubic-bezier(.65,0,.35,1),width .9s cubic-bezier(.65,0,.35,1),height .9s cubic-bezier(.65,0,.35,1),border-radius .9s}
body.dm-mapfull #argus-walker{z-index:3100}body.dm-mapfull #argus-bub{z-index:3101}
#dm-scr{position:fixed;inset:0;z-index:5000;background:#fff;display:flex;align-items:center;justify-content:center;overflow:hidden;transition:opacity .7s}
#dm-scr.off{opacity:0;pointer-events:none}
#dm-stage{position:relative;display:flex;align-items:center;justify-content:center;gap:28px}
#dm-m{height:260px;transition:transform .9s cubic-bezier(.34,1.56,.64,1)}
#dm-m .argus-sp{height:100%!important;animation:none}
#dm-word{font:600 150px/1 Outfit,system-ui,sans-serif;letter-spacing:-.04em;color:#0b0c0e;opacity:0;transform:translateX(60vw);transition:transform 1s cubic-bezier(.16,1,.3,1),opacity .6s}
#dm-word.in{opacity:1;transform:none}
#dm-tag{position:absolute;left:0;right:0;bottom:12vh;text-align:center;font:400 26px/1.3 Outfit,system-ui,sans-serif;color:#5d6470;opacity:0;transition:opacity .8s}
#dm-tag.in{opacity:1}
.dm-hop{animation:dm-hop .55s cubic-bezier(.3,.7,.4,1)}
@keyframes dm-hop{0%,100%{translate:0 0}45%{translate:0 -70px}}
.dm-drop{position:absolute;top:-40px;width:3px;height:26px;border-radius:2px;background:linear-gradient(#9cc0ff00,#3d7bff);animation:dm-fall linear infinite;opacity:.8}
@keyframes dm-fall{to{transform:translateY(110vh)}}
#dm-start{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;background:#fff;font:500 24px Outfit,system-ui;color:#5d6470;cursor:pointer}
`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  document.body.classList.add('demo');
  const cap = document.createElement('div'); cap.id = 'dm-cap'; document.body.appendChild(cap);
  const scr = document.createElement('div'); scr.id = 'dm-scr';
  scr.innerHTML = '<div id="dm-rain"></div><div id="dm-stage"><div id="dm-m"><span class="argus-sp"></span></div><div id="dm-word">Argus</div></div><div id="dm-tag"></div>';
  document.body.appendChild(scr);
  const M = $('#dm-m'), SP = () => M.querySelector('.argus-sp'), WORD = $('#dm-word'), TAG = $('#dm-tag'), RAIN = $('#dm-rain');

  async function wait(ms) { ms *= SPD; const end = performance.now() + ms; while (performance.now() < end || paused) await sleep(30); }
  function say(t, sub) { cap.innerHTML = t + (sub ? `<small>${sub}</small>` : ''); cap.classList.add('on'); }
  function hush() { cap.classList.remove('on'); }
  function scrollTo(y, ms) {
    const y0 = scrollY; y = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
    return new Promise(res => { const t0 = performance.now(); (function f(now) { const k = Math.min(1, (now - t0) / ms); window.scrollTo(0, y0 + (y - y0) * ease(k)); k < 1 ? requestAnimationFrame(f) : res(); })(t0); });
  }
  const topOf = el => el.getBoundingClientRect().top + scrollY;
  const scrollToEl = (el, ms, off) => scrollTo(topOf(el) - (off == null ? 140 : off), ms || 1200);
  function tweenT(a, b, ms) { ms *= SPD;
    A.playing = false;
    return new Promise(res => { const t0 = performance.now(); (function f(now) { const k = Math.min(1, (now - t0) / ms); A.setT(a + (b - a) * k); k < 1 ? requestAnimationFrame(f) : res(); })(t0); });
  }
  function hi(el, keep) {
    document.querySelectorAll('.dm-hi').forEach(x => x.classList.remove('dm-hi'));
    document.querySelectorAll('.dm-keep').forEach(x => x.classList.remove('dm-keep'));
    document.body.classList.toggle('dm-dim', !!keep);
    if (keep) keep.classList.add('dm-keep');
    if (el) el.classList.add('dm-hi');
  }
  function rain(on) {
    RAIN.innerHTML = '';
    if (!on) return;
    for (let i = 0; i < 70; i++) { const d = document.createElement('i'); d.className = 'dm-drop'; d.style.left = Math.random() * 100 + 'vw'; d.style.animationDuration = (.55 + Math.random() * .5) + 's'; d.style.animationDelay = (-Math.random()) + 's'; RAIN.appendChild(d); }
  }
  async function hop(n, gap) { for (let i = 0; i < n; i++) { SP().classList.remove('dm-hop'); void SP().offsetWidth; SP().classList.add('dm-hop'); await wait(gap || 650); } }
  const frame = r => SP().classList.toggle('rain', !!r);

  /* Expand the map card to full screen with a FLIP-style transition, and back. */
  const card = () => $('.mapcard');
  let ph = null;
  async function expand() {
    const c = card(), r = c.getBoundingClientRect(); window._dmR = r;
    Object.assign(c.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
    c.classList.add('dm-full'); document.body.classList.add('dm-mapfull');
    await sleep(30);
    Object.assign(c.style, { top: '0px', left: '0px', width: innerWidth + 'px', height: innerHeight + 'px', borderRadius: '0' });
    await wait(1000);
  }
  async function collapse() {
    const c = card(), r = window._dmR;
    Object.assign(c.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '' });
    await wait(950);
    c.classList.remove('dm-full'); document.body.classList.remove('dm-mapfull');
    Object.assign(c.style, { top: '', left: '', width: '', height: '' });
  }

  /* ---------- the two demo scenarios ---------- */
  const W = (u, n) => ({ u, n });
  const WIKI = W('https://en.wikipedia.org/wiki/Eaton_Fire', 'Wikipedia');
  const CALF = W('https://www.fire.ca.gov/incidents/2025/1/7/eaton-fire', 'CAL FIRE');
  const NWS = W('https://www.weather.gov/lox/', 'NWS Los Angeles');
  const EATON = {
    id: 'eaton', n: 'Eaton Fire 2025', kind: 'replay', d0: new Date(2025, 0, 6, 12), m: 0, start: 'Altadena, CA', zoom: 9,
    banner: 'Replay of real events, Jan 6 to 12, 2025. Facts and links are real; risk scores are modeled.',
    ev: [
      { n: 'Eaton Fire', t: 'Eaton Fire', k: 'fire', c: [34.2, -118.12], r: 9, p: [.5, .95, 1, .85, .55, .35, .25], hz: { fire: .97, smoke: .9, power: .8 },
        m: [[34.205, -118.09, 'Ignition, Eaton Canyon']],
        /* Approximate growth at noon each day (Jan 6 to 12), after CAL FIRE updates: starts 6:18 PM Jan 7, Santa Ana winds push it southwest into Altadena. */
        fire: { ig: [34.205, -118.09], acres: [0, 0, 10600, 13700, 14000, 14021, 14021], to: [225, 225, 225, 220, 210, 210, 210], mph: [40, 60, 55, 30, 15, 10, 10], smoke: [225, 225, 230, 230, 220, 220, 220] },
        roads: ['Lake Ave and Lincoln Ave jammed with evacuees', 'Angeles Crest Hwy (SR-2) closed', 'Power lines down across Altadena'], dest: 'south and west toward Pasadena and Glendale, away from the foothills' },
      { n: 'Santa Ana windstorm', t: 'Santa Ana winds', k: 'fire', quiet: 1, c: [34.25, -118.3], r: 70, p: [.8, 1, .9, .5, .3, .2, .15], hz: { fire: .8, power: .7, smoke: .5 } }
    ],
    orders: [
      { s: 'LA County', area: 'Altadena east of Lake Ave', t: new Date(2025, 0, 7, 19, 30), when: 'Jan 7, evening', c: [34.195, -118.11], r: 3, l: WIKI, hz: 'fire' },
      { s: 'LA County', area: 'West Altadena', t: new Date(2025, 0, 8, 3, 25), when: 'Jan 8, after 3 AM', c: [34.188, -118.158], r: 3, l: WIKI, hz: 'fire' }
    ],
    people: [
      { t: 1.28, text: 'Flames on the ridge above Eaton Canyon and the wind is insane', source: 'X', kind: 'fire', la: 34.2, lo: -118.11, yes: 64, no: 2, sample: true },
      { t: 1.4, text: 'West Altadena: embers on our street, power is out, no alert on my phone yet', source: 'Reddit', kind: 'fire', la: 34.188, lo: -118.158, yes: 41, no: 1, sample: true },
      { t: 1.5, text: 'Lake Ave bumper to bumper heading south', source: 'Instagram', kind: 'roads', la: 34.18, lo: -118.13, yes: 22, no: 3, sample: true }
    ],
    facts: [
      { d: 'Jan 6', s: 'NWS Los Angeles', t: 'Rare “Particularly Dangerous Situation” Red Flag Warning', b: 'Damaging Santa Ana winds forecast for Jan 7 and 8, with extreme fire danger.', l: NWS, k: 'fire' },
      { d: 'Jan 7, 6:18 PM', s: 'CAL FIRE', t: 'Eaton Fire starts in Eaton Canyon above Altadena', b: 'Wind gusts push it into neighborhoods within hours.', l: CALF, k: 'fire' },
      { d: 'Jan 7, evening', s: 'LA County', t: 'Evacuation orders for Altadena east of Lake Ave', b: 'The east side is told to leave first.', l: WIKI, k: 'fire' },
      { d: 'Jan 8, after 3 AM', s: 'LA County', t: 'First evacuation alerts for west Altadena', b: 'Hours after the fire reached the area. Most of the deaths were in west Altadena.', l: WIKI, k: 'fire' },
      { d: 'Jan 31', s: 'CAL FIRE', t: 'Fully contained at 14,021 acres', b: 'About 9,400 structures destroyed and 19 people killed.', l: CALF, k: 'fire' }
    ]
  };
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const STORM = {
    id: 'future', n: 'Simulated hurricane', kind: 'sim', d0: today, m: 8, start: 'Charleston, SC', zoom: 2.6,
    banner: 'Simulated future scenario: this hurricane is not real. It shows how Argus warns days before landfall.',
    ev: [
      { n: 'Hurricane (simulated)', t: 'Simulated hurricane', k: 'storm', tr: [[23.2, -66.5], [25.3, -70.6], [27.6, -74.4], [30.0, -77.6], [32.6, -79.8], [34.9, -80.4], [36.8, -79.6]], r: [150, 175, 200, 220, 210, 170, 130],
        p: [.35, .55, .75, .95, 1, .5, .25], hz: { storm: .97, flood: .88, power: .9, severe: .5 },
        w: [45, 65, 90, 115, 105, 60, 40],
        roads: ['I-26 westbound: lane reversal likely', 'US-17 coastal: flooding at high tide'], dest: 'inland and west, away from the coast' }
    ],
    facts: null
  };
  const view = v => { const b = document.querySelector(`[data-go="${v}"]`); if (b) b.click(); };
  function setSc(sc, la, lo, label) {
    A.S = sc; sc._orders = null;

    if ($('#chip')) $('#chip').innerHTML = sc.kind === 'replay' ? '<span class="dot" style="background:#ffb21e"></span>Replay · real event, modeled scores' : '<span class="dot" style="background:#7a5cff"></span>Simulated scenario · not a real storm';
    if ($('#banner')) { $('#banner').hidden = false; $('#banner').textContent = sc.banner; } if(0) $('#banner').textContent = sc.banner;
    A.playing = false; A.T = 0; A.drawScenario(); A.drawLive(); A.drawTLDays();
    $('#q').value = label; A.setPlace(la, lo, label);
  }

  async function run() {
    /* reset */
    scr.classList.remove('off'); WORD.classList.remove('in'); TAG.classList.remove('in'); M.style.transform = ''; frame(false); rain(false); hush(); hi(null);
    setSc(EATON, 34.188, -118.158, 'West Altadena, CA');
    A.setT(0); window.scrollTo(0, 0);

    /* 1. Intro (about 5 s): the mascot hops on his cloud, rain starts, umbrella up, then the logo. */
    await wait(300);
    await hop(2, 560);
    rain(true); await wait(350); frame(true); await hop(1, 500);
    WORD.classList.add('in');
    TAG.textContent = 'Know what’s coming to your address, and what to do about it.'; TAG.classList.add('in');
    await wait(2000);
    scr.classList.add('off'); rain(false);
    await wait(600);

    /* 2. Past case: Eaton Fire, January 2025 (about 25 s). */
    await expand(); A.fly(39, -98, 1.15);
    await wait(900); A.fly(34.19, -118.14, 7); await wait(1700);
    A.fly(37, -100, 1.3); await wait(1400);
    await collapse(); A.fly(34.19, -118.14, 7);
    hi($('#rec .rec'));
    say('Jan 6, 2025: forecasters warn of extreme Santa Ana winds.', 'A day before the Eaton Fire, Argus already tells West Altadena: <b>Prepare</b>');
    await wait(3600);
    hi(null); hush();
        await expand();
    A.fly(34.19, -118.13, 9);
    say('Jan 7, 6:18 PM: the Eaton Fire starts above Altadena.', 'Argus maps it and checks every address downwind');
    await tweenT(0, 1.32, 3000);
    await wait(1200);
    say('Neighbors post flames and embers. Argus puts their posts beside official alerts.', 'Official alerts for west Altadena didn’t come until after 3 AM, hours later');
    await tweenT(1.32, 1.7, 2600);
    await wait(1400);
    hush();
    await collapse();
    await scrollTo(0, 900);
    hi($('#rec .rec'));
    say('When the order comes, Argus says <b>Evacuate</b>, with where to go.', 'People on Prepare since Jan 6 had a bag packed and a route out');
    await wait(2800);
    hi(null); hush();

    /* 3. Future case: a simulated hurricane forming off the East Coast (about 20 s). */
    view('now'); await scrollTo(0, 700);
    setSc(STORM, 32.777, -79.931, 'Charleston, SC');
    A.setT(0);
    await wait(300);
        await expand();
    A.fly(28.5, -74, 2.6);
    say('Next: a hurricane forms far off the East Coast.', 'Simulated scenario, not a real storm');
    await tweenT(0, 1.2, 3200);
    A.fly(32.78, -79.93, 4.5);
    say('Days before landfall, Argus forecasts the risk for Charleston.', 'Forecast track, surge, wind and rain, turned into one chance per day');
    await tweenT(1.2, 1.6, 2400);
    hush();
    await collapse();
    await scrollTo(0, 900);
    hi($('#rec .rec'));
    say('One clear answer first: <b>Prepare</b>, with days to spare.', 'Argus says Evacuate only when officials order it');
    await wait(3000);
    view('week'); const week = $('#week-h').closest('section');
    const sb = document.querySelector('#risk [data-hz="storm"]'); if (sb) sb.click();
    await wait(300);
    hi($('#risk'));
    say('Every score shows its receipts.', 'The data behind each number: NHC, NWS, USGS and more');
    await wait(3200);
    hi(null); hush();

    /* Live today: WeatherNext 2 odds and local news for Orange County. */
    const live = document.querySelector('#seg [data-s="week"]');
    if (live) {
      view('now'); live.click(); await wait(600);
      say('And every day, for real: live odds from Google WeatherNext 2.', '64 forecast runs, plus local news and official updates found by Tavily');
      await wait(2600);
      view('week'); await wait(2600);
      hush(); hi(null);
    }

    /* 4. Outro: white screen, mascot hops left, the name slides in from the right. */
    rain(false); frame(false); WORD.classList.remove('in'); TAG.classList.remove('in');
    M.style.transform = 'translateX(16vw) scale(1.15)';
    scr.classList.remove('off');
    await wait(900);
    M.style.transform = 'translateX(0) scale(1)';
    SP().classList.remove('dm-hop'); void SP().offsetWidth; SP().classList.add('dm-hop');
    await wait(400);
    WORD.classList.add('in');
    await wait(800);
    TAG.textContent = 'Argus. Ready for anything.'; TAG.classList.add('in');
    await wait(1200);
    await hop(2, 650);
  }

  let running = false;
  async function go() { if (running) return; running = true; try { await run(); } finally { running = false; } }
  addEventListener('keydown', e => { if (e.key === 'r' || e.key === 'R') location.reload(); if (e.key === 'p' || e.key === 'P') paused = !paused; });
  /* Wait for the map and the sprite to load. */
  async function ready() {
    for (let i = 0; i < 100; i++) { if (A.toScreen && A.toScreen(30, -90) ) break; await sleep(100); }
    await sleep(600);
    if (new URLSearchParams(location.search).has('wait')) {
      const b = document.createElement('div'); b.id = 'dm-start'; b.textContent = 'Click to start the Argus demo'; document.body.appendChild(b);
      b.onclick = () => { b.remove(); go(); };
    } else { await sleep(1400); go(); }
  }
  ready();
})();
