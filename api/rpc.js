// POST /api/rpc  { fn, args }  ->  { ok, data } or { ok: false, error }
// The same calls the page used to make to the Apps Script web app.
import { API } from '../lib/hub.js';

export const config = { maxDuration: 30 };

function readBody(req) {
  const b = req.body;
  if (b && typeof b === 'object' && !Buffer.isBuffer(b)) return b;
  return JSON.parse(Buffer.isBuffer(b) ? b.toString('utf8') : String(b || '{}'));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ ok: false, error: 'POST_ONLY' }); return; }
  let out;
  try {
    const r = readBody(req);
    const name = String((r && r.fn) || '');
    if (!Object.prototype.hasOwnProperty.call(API, name) || !Array.isArray(r.args)) throw new Error('BAD_REQUEST');
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const origin = (/^localhost(:\d+)?$/.test(host) ? 'http://' : 'https://') + host;
    const data = name === 'getAll' ? await API.getAll(r.args[0], { origin }) : await API[name](...r.args);
    out = { ok: true, data };
  } catch (err) {
    const msg = String((err && err.message) || err);
    // Error codes are UPPER_CASE words; anything else is an unexpected failure, kept out of the reply.
    if (!/^[A-Z_]+$/.test(msg)) console.error(err);
    out = { ok: false, error: /^[A-Z_]+$/.test(msg) ? msg : 'SERVER_ERROR' };
  }
  res.status(200).json(out);
}
