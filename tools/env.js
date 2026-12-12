/* Reads keys from .env.local (or .env) in the project folder into process.env, for the local tools.
   Both files are git-ignored, so keys never reach the repo. Variables already set in your shell win.
   Owner: Alec. */
const fs = require('fs'), path = require('path');
for (const name of ['.env.local', '.env']) {
  let text;
  try { text = fs.readFileSync(path.join(__dirname, '..', name), 'utf8'); } catch (e) { continue; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const v = m[2].replace(/^(['"])(.*)\1$/, '$2');
    if (v && process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
