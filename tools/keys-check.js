/* Check that your Tavily and Anthropic keys work, without spending search credits.
   node tools/keys-check.js   (keys from .env.local, see .env.example, or your shell)
   Runs only here, never on the live site (a public check could be used to spend your Claude tokens). Owner: Alec. */
require('./env');
const { health } = require('./health.js');
(async () => {
  const h = await health(process.env);
  const line = (name, x, extra) => console.log(`${name.padEnd(10)} ${!x.configured ? 'NOT SET' : x.ok ? 'WORKS' : 'FAILS'}${x.configured ? ` (${x.ms} ms)` : ''}${x.ok && extra ? '  ' + extra : ''}${x.error ? '  ' + x.error : ''}`);
  line('Tavily', h.tavily, h.tavily.plan ? `plan ${h.tavily.plan}${h.tavily.creditsLeft != null ? ', ' + h.tavily.creditsLeft + ' credits left' : ''}` : '');
  line('Anthropic', h.anthropic, `model ${h.anthropic.answeredBy || h.anthropic.model}`);
  console.log(h.ready ? '\nBoth keys work.' : '\nNot ready: see above.');
  process.exitCode = h.ready ? 0 : 1;
})();
