// GET /api/cron  (Vercel Cron, once a day): due-soon emails, Instagram tasks, and the
// reminder the day before each board meeting. ?task=test-reminder sends Avi a test reminder.
import { sendBoardReminders, sendTestReminderToAvi } from '../lib/hub.js';
import { same } from '../lib/util.js';

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret || !same(req.headers.authorization || '', 'Bearer ' + secret)) { res.status(401).json({ ok: false }); return; }
  try {
    const result = (req.query || {}).task === 'test-reminder' ? await sendTestReminderToAvi() : await sendBoardReminders();
    res.status(200).json({ ok: true, result });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: String(e.message || e) });
  }
}
