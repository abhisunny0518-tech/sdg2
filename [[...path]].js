/* Vercel serverless entry point.
   Every request (pages, API, static assets) is routed here by the rewrite in
   vercel.json, and the whole existing router from server.js handles it.

   Depending on how the platform reports the rewritten URL, the original path
   may arrive as req.url, as the dynamic route parameter, or prefixed with
   /api/. The logic below normalises all three cases back to the real path. */
const fs = require('fs');
const path = require('path');
const { handler, hasRoute, isPage, PUBLIC } = require('../server.js');

function fileExists(p) {
  try {
    const safe = path.normalize(p).replace(/^(\.\.[/\\])+/, '');
    return fs.existsSync(path.join(PUBLIC, safe)) && fs.statSync(path.join(PUBLIC, safe)).isFile();
  } catch { return false; }
}

module.exports = function vercelHandler(req, res) {
  try {
    const u = new URL(req.url, 'http://localhost');
    let pathname = decodeURIComponent(u.pathname);
    const params = u.searchParams;

    if (pathname === '/api/[[...path]]' || pathname === '/api/render') {
      // rewrite filled the catch-all route parameter
      const seg = params.getAll('path').map(s => String(s).replace(/^\/+|\/+$/g, '')).join('/');
      pathname = '/' + seg;
    } else if (pathname.startsWith('/api/') && !hasRoute(req.method, pathname)) {
      // looks like /api/<original> after a rewrite — strip it if the target really exists
      const alt = pathname.slice(4);
      if (hasRoute(req.method, alt) || isPage(alt) || fileExists(alt)) pathname = alt;
    }

    params.delete('path');
    const qs = params.toString();
    req.url = pathname + (qs ? '?' + qs : '');
  } catch { /* fall through with whatever url we have */ }

  return handler(req, res);
};
