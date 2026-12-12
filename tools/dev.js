/* Local dev server: the static site plus the live endpoints (/api/people, /api/signals).
   Keys come from .env.local (see .env.example) or your shell, never from the repo.
   node tools/dev.js   then open http://localhost:3000
   Owner: Alec. */
require('./env');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = +process.env.PORT || 3000;
const API = { '/api/people': require('../api/people.js'), '/api/signals': require('../api/signals.js') };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    if (API[u.pathname]) return await API[u.pathname](req, res);
    let p;
    try { p = decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname); } catch (e) { res.statusCode = 400; return res.end('Bad address'); }
    const f = path.join(ROOT, p);
    /* Only files inside the project, and never dotfiles such as .env.local or .git. */
    if (!f.startsWith(ROOT + path.sep) || /(^|[\\/])\./.test(path.relative(ROOT, f))) { res.statusCode = 404; return res.end(); }
    fs.readFile(f, (e, b) => { if (e) { res.statusCode = 404; return res.end('Not found'); } res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); res.end(b); });
  } catch (e) {
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  }
}).listen(PORT, () => console.log(`Argus on http://localhost:${PORT}  (Tavily ${process.env.TAVILY_API_KEY ? 'on' : 'off'}, Claude ${process.env.ANTHROPIC_API_KEY ? 'on' : 'off'})`));
