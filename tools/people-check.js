/* Run What people are saying for one place against live Tavily and print what comes back.
   node tools/people-check.js "Irvine, CA" 33.684 -117.826   (keys from .env.local or your shell)
   Costs 2 Tavily credits, 3 when the first two find little. Owner: Alec. */
require('./env');
const { people } = require('../api/people.js');
const [label = 'Irvine, CA', la = '33.684', lo = '-117.826'] = process.argv.slice(2);
(async () => {
  if (!process.env.TAVILY_API_KEY) return console.log('Add TAVILY_API_KEY to .env.local first (copy .env.example). See SETUP.md.');
  const t0 = Date.now();
  const r = await people({ la, lo, label, scenario: 'week' }, process.env);
  const b = r.body, m = b.meta || {};
  console.log(`${label}: ${b.unavailable ? 'unavailable (' + b.unavailable + ')' : (b.items || []).length + ' items'} in ${Date.now() - t0} ms`);
  if (m.area) console.log(`searched "${m.area}": ${m.searches} searches${m.failed ? " (" + m.failed + " failed)" : ""}, ${m.found} results, ${m.kept} kept after the hazard and area filter`);
  for (const i of b.items || []) console.log(`- ${i.kind.padEnd(6)} ${String(i.source).padEnd(18)} ${(i.postedAt ? i.postedAt.slice(0, 16) : i.window === 'week' ? 'past week' : 'time unknown').padEnd(16)}  ${i.text}\n  ${i.url}`);
})().catch(e => { console.error(e); process.exit(1); });
