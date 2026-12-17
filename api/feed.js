// GET /api/feed?feed=TOKEN  -> the live calendar feed that calendar apps subscribe to.
import { buildFeed } from '../lib/hub.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const body = await buildFeed((req.query || {}).feed);
  if (!body) { res.status(404).setHeader('Content-Type', 'text/plain; charset=utf-8').send('That calendar link is not valid.'); return; }
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.status(200).send(body);
}
