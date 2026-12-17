// GET /api/ics?ics=1&d=YYYY-MM-DD[&k=m][&r=1][&t=title][&n=note]
// A calendar file for "Add to Apple Calendar". It holds only what the link carries.
import { buildIcs } from '../lib/hub.js';

export default function handler(req, res) {
  const body = buildIcs(req.query || {});
  if (!body) { res.status(400).setHeader('Content-Type', 'text/plain; charset=utf-8').send('That calendar link is not valid.'); return; }
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="' + (req.query.k === 'm' ? 'siwi-board-meeting.ics' : 'siwi-event.ics') + '"');
  res.status(200).send(body);
}
