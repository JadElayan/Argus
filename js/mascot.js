/* Argus mascot sprite animations. Wraps A.mascot (js/ui.js) to tag the SVG parts
   and injects its own scoped CSS keyframes. All selectors start with .argus-m.
   Moods: stay = idle bob + blink + ear sway; prep = ear twitch + look-around;
   evac = urgent bounce + shake + waving ear. One-shot hop when the mood changes. */
window.A = window.A || {};
(function () {
  if (typeof A.mascot !== 'function' || A.mascot.__argusAnimated) return;

  const CSS = `
.argus-m{overflow:visible}
.argus-m .argus-m-hopper,.argus-m .argus-m-shake,.argus-m .argus-m-body,.argus-m .argus-m-ear,.argus-m .argus-m-look,.argus-m .argus-m-eyes{transform-box:fill-box}
.argus-m .argus-m-hopper,.argus-m .argus-m-shake,.argus-m .argus-m-body{transform-origin:50% 100%}
.argus-m .argus-m-ear{transform-origin:50% 100%}
.argus-m .argus-m-look,.argus-m .argus-m-eyes{transform-origin:50% 50%}
/* stay: calm idle */
.argus-m-stay .argus-m-body{animation:argus-m-bob 3s ease-in-out infinite}
.argus-m-stay .argus-m-eyes{animation:argus-m-blink 4s infinite}
.argus-m-stay .argus-m-ear-l{animation:argus-m-sway 3.6s ease-in-out infinite}
.argus-m-stay .argus-m-ear-r{animation:argus-m-sway 3.6s ease-in-out -1.8s infinite}
/* prep: alert */
.argus-m-prep .argus-m-body{animation:argus-m-bob 1.6s ease-in-out infinite}
.argus-m-prep .argus-m-eyes{animation:argus-m-blink 3.2s .6s infinite}
.argus-m-prep .argus-m-look{animation:argus-m-look 4s ease-in-out infinite}
.argus-m-prep .argus-m-ear-l{animation:argus-m-twitch 2.4s ease-in-out infinite}
.argus-m-prep .argus-m-ear-r{animation:argus-m-twitch 2.4s ease-in-out -1.1s infinite}
/* evac: urgent */
.argus-m-evac .argus-m-body{animation:argus-m-bounce .55s cubic-bezier(.3,0,.5,1) infinite alternate}
.argus-m-evac .argus-m-shake{animation:argus-m-shake 1.8s linear infinite}
.argus-m-evac .argus-m-eyes{animation:argus-m-blink 5s 1s infinite}
.argus-m-evac .argus-m-ear-l{animation:argus-m-perk .55s ease-in-out infinite alternate}
.argus-m-evac .argus-m-ear-r{animation:argus-m-wave .7s ease-in-out infinite alternate}
/* one-shot hop on mood change */
.argus-m-hop .argus-m-hopper{animation:argus-m-hop .6s cubic-bezier(.2,.8,.3,1) 1}
@keyframes argus-m-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-1.8px)}}
@keyframes argus-m-blink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes argus-m-sway{0%,100%{transform:rotate(0)}50%{transform:rotate(3deg)}}
@keyframes argus-m-twitch{0%,70%,100%{transform:rotate(0) scaleY(1)}75%{transform:rotate(-7deg) scaleY(1.05)}80%{transform:rotate(5deg) scaleY(1.05)}85%{transform:rotate(0) scaleY(1.03)}}
@keyframes argus-m-look{0%,15%,100%{transform:translateX(0)}25%,45%{transform:translateX(-3px)}55%,75%{transform:translateX(3px)}85%{transform:translateX(0)}}
@keyframes argus-m-bounce{from{transform:translateY(0) scale(1.02,.98)}to{transform:translateY(-5px) scale(.98,1.02)}}
@keyframes argus-m-shake{0%,60%,100%{transform:translateX(0)}64%{transform:translateX(-1.5px)}68%{transform:translateX(1.5px)}72%{transform:translateX(-1.5px)}76%{transform:translateX(1.5px)}80%{transform:translateX(0)}}
@keyframes argus-m-perk{from{transform:scaleY(1)}to{transform:scaleY(1.08)}}
@keyframes argus-m-wave{from{transform:rotate(-6deg)}to{transform:rotate(16deg)}}
@keyframes argus-m-hop{0%{transform:translateY(0) scale(1)}25%{transform:translateY(0) scale(1.08,.9)}55%{transform:translateY(-14px) scale(.95,1.06)}80%{transform:translateY(0) scale(1.06,.94)}100%{transform:translateY(0) scale(1)}}
@media (prefers-reduced-motion:reduce){.argus-m,.argus-m *{animation:none!important}}
`;
  function injectStyle() {
    if (document.getElementById('argus-m-style')) return;
    const st = document.createElement('style');
    st.id = 'argus-m-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
  injectStyle();

  const HOP_MS = 600;
  let lastMood = null, hopUntil = 0;

  function decorate(svg, mood) {
    if (typeof svg !== 'string' || svg.indexOf('<svg') !== 0) return svg;
    mood = mood === 'evac' || mood === 'prep' ? mood : 'stay';
    const now = Date.now();
    if (mood !== lastMood) { hopUntil = now + HOP_MS; lastMood = mood; }
    const hop = now < hopUntil;
    const open = svg.indexOf('>') + 1, close = svg.lastIndexOf('</svg>');
    if (open <= 0 || close < open) return svg;
    let head = svg.slice(0, open), inner = svg.slice(open, close);
    // ears: the two rotated <g> groups (left first, then right)
    let ear = 0;
    inner = inner.replace(/<g transform="rotate\([^"]*\)">[\s\S]*?<\/g>/g, m => `<g class="argus-m-ear argus-m-ear-${ear++ ? 'r' : 'l'}">${m}</g>`);
    // eyes: two adjacent dark shapes (round eyes for evac, tall pills otherwise)
    inner = inner.replace(/(<(?:circle cx="40" cy="60"|rect x="36\.5" y="53")[^>]*\/>\s*<(?:circle cx="60" cy="60"|rect x="56\.5" y="53")[^>]*\/>)/, '<g class="argus-m-look"><g class="argus-m-eyes">$1</g></g>');
    const cls = `argus-m argus-m-${mood}${hop ? ' argus-m-hop' : ''}`;
    head = /\sclass="/.test(head) ? head.replace(/\sclass="/, ` class="${cls} `) : head.replace('<svg', `<svg class="${cls}"`);
    if (hop) setTimeout(() => document.querySelectorAll('.argus-m-hop').forEach(el => el.classList.remove('argus-m-hop')), HOP_MS + 50);
    return `${head}<g class="argus-m-hopper"><g class="argus-m-shake"><g class="argus-m-body">${inner}</g></g></g></svg>`;
  }

  const orig = A.mascot;
  A.mascot = function (mood, s) { return decorate(orig.apply(this, arguments), mood); };
  A.mascot.__argusAnimated = true;
  A.mascotDecorate = decorate;
})();
