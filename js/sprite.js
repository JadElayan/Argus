/* Argus sprite mascot. Owner: Jad.
   Uses the team's own sprite sheet (img/argus-sprites.png: two equal frames side by side, 1 on a cloud, 2 under an umbrella).
   - Replaces the drawn mascot in the header and verdict card with the sprite (falls back to the old drawing if the image is missing).
   - A small walker lives on the map: it walks to the address you check, "works" while Argus checks sources,
     then reports the verdict. Tap it to hear the verdict again. It strolls a little when idle.
   All styles are scoped to .argus-sp. */
window.A = window.A || {};
(function () {
  const SRC = 'img/argus-sprites.png';
  const RAINY = { storm: 1, flood: 1, severe: 1, winter: 1, power: 1 };
  let ok = false;
  const orig = A.mascot;

  const CSS = `
.argus-sp{display:inline-block;flex:none;background:url("${SRC}") no-repeat 0 50%/200% 100%;image-rendering:pixelated;aspect-ratio:203/185;vertical-align:middle}
.argus-sp.rain{background-position:100% 50%}
.argus-sp.bob{animation:argus-sp-bob 2.8s steps(1,end) infinite}
.argus-sp.rain.bob{animation-duration:3.6s}
.argus-sp.evac{animation:argus-sp-bob .7s steps(1,end) infinite}
#argus-walker{position:fixed;left:0;top:0;z-index:4;width:40px;pointer-events:auto;cursor:pointer;transition:transform 1.4s linear;will-change:transform;background:none;border:0;padding:0}
#argus-walker .argus-sp{width:40px;display:block}
#argus-walker.walk .argus-sp{animation:argus-sp-step .32s steps(1,end) infinite}
#argus-walker.flip .argus-sp{transform:scaleX(-1)}
#argus-walker.hop .argus-sp{animation:argus-sp-hop .5s cubic-bezier(.2,.8,.3,1) 1}
#argus-walker .tool{position:absolute;right:-10px;top:8px;font:12px/1 system-ui;opacity:0;transform-origin:20% 80%}
#argus-walker.work .tool{opacity:1;animation:argus-sp-tap .45s ease-in-out infinite alternate}
#argus-bub{position:fixed;z-index:5;max-width:210px;padding:6px 9px;border-radius:8px;background:rgba(15,20,30,.92);color:#fff;font:500 12px/1.35 system-ui,-apple-system,sans-serif;pointer-events:none;opacity:0;transition:opacity .2s;transform:translate(-50%,-100%);white-space:normal;box-shadow:0 2px 8px rgba(0,0,0,.2)}
#argus-bub.on{opacity:1}
#argus-bub b{font-weight:650}
@keyframes argus-sp-bob{0%,47%{transform:translateY(0)}48%,71%{transform:translateY(-1px)}72%,100%{transform:translateY(0)}}
@keyframes argus-sp-step{0%,49%{transform:translateY(0) rotate(-2deg)}50%,100%{transform:translateY(-2px) rotate(2deg)}}
#argus-walker.walk.flip .argus-sp{animation-name:argus-sp-stepf}
@keyframes argus-sp-stepf{0%,49%{transform:scaleX(-1) translateY(0) rotate(2deg)}50%,100%{transform:scaleX(-1) translateY(-2px) rotate(-2deg)}}
@keyframes argus-sp-hop{0%,100%{transform:translateY(0)}40%{transform:translateY(-10px)}}
@keyframes argus-sp-tap{from{transform:rotate(-25deg)}to{transform:rotate(20deg)}}
@media (prefers-reduced-motion:reduce){.argus-sp,#argus-walker .argus-sp,#argus-walker .tool{animation:none!important}#argus-walker{transition:none}}
`;
  const st = document.createElement('style'); st.id = 'argus-sp-style'; st.textContent = CSS; document.head.appendChild(st);

  /* Which frame: umbrella when wet or worse weather drives the call, cloud when calm. */
  function frame(mood) {
    try {
      if (mood === 'stay') return '';
      const M = A.HERE && A.model(A.HERE.la, A.HERE.lo), L = M && A.level(M);
      if (L && L.h && RAINY[L.h]) return 'rain';
      return mood === 'evac' ? 'rain' : '';
    } catch (e) { return ''; }
  }
  const html = (mood, s) => `<span class="argus-sp bob ${frame(mood)} ${mood === 'evac' ? 'evac' : ''}" style="height:${s}px" role="img" aria-label="Argus mascot"></span>`;

  const img = new Image();
  img.onload = () => { ok = true; A.mascot = (mood, s) => html(mood, s); refresh(); boot(); };
  img.onerror = () => { ok = false; boot(); };
  img.src = SRC;

  function refresh() { if (A.HERE && A.rerender) A.rerender(); }

  /* ---------- walker on the map ---------- */
  let W, bub, pos = null, busy = 0, idleT = null, bubT = null;
  function boot() {
    if (W) return;
    W = document.createElement('button'); W.id = 'argus-walker'; W.type = 'button'; W.setAttribute('aria-label', 'Argus mascot: tap to hear the verdict');
    W.innerHTML = (ok ? '<span class="argus-sp"></span>' : `<span style="display:block;width:30px">${orig ? orig('stay', 30) : ''}</span>`) + '<span class="tool" aria-hidden="true">🔧</span>';
    bub = document.createElement('div'); bub.id = 'argus-bub'; bub.setAttribute('role', 'status');
    document.body.append(W, bub);
    W.onclick = () => { hop(); say(verdict(), 4200); };
    document.addEventListener('argus:place', () => work());
    setInterval(follow, 250);
    idle();
  }
  const target = () => { if (!A.HERE || !A.toScreen) return null; const p = A.toScreen(A.HERE.la, A.HERE.lo); return p && isFinite(p[0]) ? [p[0] + 14, p[1] - 40] : null; };
  function moveTo(x, y, walk) {
    const vw = innerWidth, vh = innerHeight; x = Math.max(4, Math.min(vw - 34, x)); y = Math.max(60, Math.min(vh - 110, y));
    const d = pos ? Math.hypot(x - pos[0], y - pos[1]) : 0;
    if (pos && x < pos[0] - 1) W.classList.add('flip'); else if (pos && x > pos[0] + 1) W.classList.remove('flip');
    W.style.transitionDuration = walk && d > 3 ? Math.min(2.4, d / 120) + 's' : '0s';
    if (walk && d > 3) { W.classList.add('walk'); clearTimeout(W._wt); W._wt = setTimeout(() => W.classList.remove('walk'), Math.min(2400, d / 120 * 1000)); }
    W.style.transform = `translate(${x}px,${y}px)`; pos = [x, y];
    if (frameOf()) W.querySelector('.argus-sp').classList.toggle('rain', frameOf() === 'rain');
    placeBub();
  }
  const frameOf = () => ok ? (frame(curMood()) || 'cloud') : null;
  const curMood = () => { try { return A.level(A.model(A.HERE.la, A.HERE.lo)).lv; } catch (e) { return 'stay'; } };
  let lastT = null;
  /* The map is a card in the page: show the walker only while its spot is inside the visible card. */
  function inMap(t) {
    const m = document.getElementById('map'); if (!m || !t) return false;
    const r = m.getBoundingClientRect(), x = t[0] - 16, y = t[1] + 44;
    return x > r.left + 8 && x < r.right - 8 && y > Math.max(r.top, 0) + 40 && y < Math.min(r.bottom, innerHeight) - 8;
  }
  function follow() {
    const t = target(), on = inMap(t);
    W.style.visibility = on ? '' : 'hidden'; if (!on) bub.classList.remove('on');
    if (!t) return;
    if (!lastT || Math.hypot(t[0] - lastT[0], t[1] - lastT[1]) > 2) { const far = !lastT || Math.hypot(t[0] - lastT[0], t[1] - lastT[1]) > 60; lastT = t; moveTo(t[0], t[1], !far); }
  }
  function placeBub() { if (!pos) return; bub.style.left = (pos[0] + 15) + 'px'; bub.style.top = (pos[1] - 6) + 'px'; }
  function say(h, ms) { bub.innerHTML = h; if (W.style.visibility === 'hidden') return; bub.classList.add('on'); placeBub(); clearTimeout(bubT); if (ms) bubT = setTimeout(() => bub.classList.remove('on'), ms); }
  function hop() { W.classList.remove('hop'); void W.offsetWidth; W.classList.add('hop'); setTimeout(() => W.classList.remove('hop'), 520); }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function verdict() {
    try {
      const M = A.model(A.HERE.la, A.HERE.lo), L = A.level(M), T = { stay: 'Stay', prep: 'Prepare', evac: 'Evacuate' }[L.lv];
      if (L.order) return `<b>${T}.</b> ${esc(L.order.by)} ordered it.`;
      if (!L.h) return `<b>${T}.</b> Nothing major in the next 7 days here.`;
      const r = M[L.h]; return `<b>${T}.</b> ${esc(A.HN[L.h].n)} peaks at ${Math.round(r.pk * 100)}%.`;
    } catch (e) { return 'Pick a spot and I’ll check it.'; }
  }
  /* "At work": walk over, check sources one by one, then report. */
  async function work() {
    const my = ++busy; clearTimeout(idleT);
    W.classList.add('work');
    const steps = A.S && A.S.kind === 'replay' ? ['Reading the replay timeline…', 'Checking official orders…'] : ['Checking NWS alerts…', 'Checking USGS quakes…', 'Checking SPC outlooks…'];
    for (const s of steps) { if (my !== busy) return; say(s); await new Promise(r => setTimeout(r, 650)); }
    if (my !== busy) return;
    W.classList.remove('work'); hop(); say(verdict(), 4200); idle();
  }
  /* Idle: a short stroll near the address, then back. */
  function idle() {
    clearTimeout(idleT);
    idleT = setTimeout(() => {
      const t = target();
      if (t && !document.hidden) { const dx = (Math.random() < .5 ? -1 : 1) * (18 + Math.random() * 22); moveTo(t[0] + dx, t[1], true); setTimeout(() => { const b = target(); if (b) moveTo(b[0], b[1], true); }, 2600); }
      idle();
    }, 9000 + Math.random() * 5000);
  }
})();
