/* Check that your Tavily and Anthropic keys work, without spending search credits.
   TAVILY_API_KEY=tvly-... ANTHROPIC_API_KEY=sk-ant-... node tools/keys-check.js
   On the live site the same check is GET /api/health. Owner: Alec. */
const { health } = require('../api/health.js');
(async () => {
  const h = await health(process.env);
  const line = (name, x, extra) => console.log(`${name.padEnd(10)} ${!x.configured ? 'NOT SET' : x.ok ? 'WORKS' : 'FAILS'}${x.configured ? ` (${x.ms} ms)` : ''}${x.ok && extra ? '  ' + extra : ''}${x.error ? '  ' + x.error : ''}`);
  line('Tavily', h.tavily, h.tavily.plan ? `plan ${h.tavily.plan}${h.tavily.creditsLeft != null ? ', ' + h.tavily.creditsLeft + ' credits left' : ''}` : '');
  line('Anthropic', h.anthropic, `model ${h.anthropic.answeredBy || h.anthropic.model}`);
  console.log(h.ready ? '\nBoth keys work.' : '\nNot ready: see above.');
  process.exitCode = h.ready ? 0 : 1;
})();
