// Local test server: serves the page and runs api/*.js like Vercel does.
// Usage: DATABASE_URL=postgres://... node scripts/dev.mjs [port]
// Emails are not sent locally (no RESEND_API_KEY); they're printed here instead.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { outbox } from '../lib/mail.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || 3000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

setInterval(() => {
  while (outbox.length) { const m = outbox.shift(); console.log('\n[email] to ' + m.to + ': ' + m.subject + '\n' + m.body); }
}, 500);

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (u.pathname.startsWith('/api/')) {
    const name = u.pathname.slice(5).replace(/[^a-z]/g, '');
    const file = path.join(root, 'api', name + '.js');
    if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString('utf8');
    const ct = String(req.headers['content-type'] || '');
    req.query = Object.fromEntries(u.searchParams);
    req.body = ct.includes('application/json') && raw ? JSON.parse(raw) : raw;
    res.status = c => { res.statusCode = c; return res; };
    res.json = b => { if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(b)); return res; };
    res.send = b => { res.end(b); return res; };
    try { await (await import(pathToFileURL(file).href)).default(req, res); }
    catch (e) { console.error(e); res.statusCode = 500; res.end('error'); }
    return;
  }
  let p = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  if (!p.startsWith(root) || p.includes(path.sep + '.') || p.includes('node_modules') || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(p).pipe(res);
}).listen(port, () => console.log('Board hub on http://localhost:' + port));
