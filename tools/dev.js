/* Local dev server: the static site plus /api/people, with keys from your shell (never from the repo).
   TAVILY_API_KEY=tvly-... [ANTHROPIC_API_KEY=sk-ant-...] node tools/dev.js   then open http://localhost:3000
   Owner: Alec. */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = +process.env.PORT || 3000;
const people = require('../api/people.js');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname === '/api/people') return people(req, res);
  const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!f.startsWith(ROOT + path.sep) || /(^|[\\/])\./.test(path.relative(ROOT, f))) { res.statusCode = 404; return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.statusCode = 404; return res.end('Not found'); } res.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); res.end(b); });
}).listen(PORT, () => console.log(`Argus on http://localhost:${PORT}  (Tavily ${process.env.TAVILY_API_KEY ? 'on' : 'off'}, Claude ${process.env.ANTHROPIC_API_KEY ? 'on' : 'off'})`));
