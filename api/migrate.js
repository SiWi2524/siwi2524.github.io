// POST /api/migrate  (one-time import from the Google Sheet)
// Called by migrateToNeon() in the Apps Script project. Needs Authorization: Bearer MIGRATE_SECRET.
// Replaces every table with what the Sheet sends, so it can be run again right before switching over.
// Remove MIGRATE_SECRET from Vercel after the switch to turn this off.
import { db, ensureSchema, putRow, kvPut, TABS, LOGINS, qi } from '../lib/db.js';
import { same } from '../lib/util.js';

export const config = { maxDuration: 60 };
const KEEP = /^(FEED_TOKEN|reminderSent|due_.+|ig_.+|ev_[A-Za-z0-9]+)$/;

export default async function handler(req, res) {
  const secret = process.env.MIGRATE_SECRET || '';
  if (secret.length < 32 || !same(req.headers.authorization || '', 'Bearer ' + secret)) { res.status(401).json({ ok: false }); return; }
  if (req.method !== 'POST') { res.status(405).json({ ok: false }); return; }
  const b = typeof req.body === 'object' && !Buffer.isBuffer(req.body) ? req.body : JSON.parse(String(req.body || '{}'));
  const tabs = b.tabs || {}, props = b.props || {};
  const all = Object.assign({}, TABS, { logins: LOGINS });
  const counts = {};
  const c = await db().connect();
  try {
    await ensureSchema(c);
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(2524)');
    for (const col of Object.keys(all)) {
      await c.query('TRUNCATE ' + qi(col) + ' RESTART IDENTITY');
      const seen = {};
      counts[col] = 0;
      for (const row of Array.isArray(tabs[col]) ? tabs[col] : []) {
        const id = String((row && row.id) || '');
        if (!id || seen[id]) continue;
        seen[id] = true;
        const o = {};
        all[col].forEach(k => { o[k] = row[k] == null ? '' : String(row[k]); });
        await putRow(c, col, o);
        counts[col]++;
      }
    }
    await c.query("DELETE FROM kv WHERE exp IS NULL OR k LIKE 'ev\\_%'");
    let kept = 0;
    for (const k of Object.keys(props)) {
      if (!KEEP.test(k)) continue;
      let ttl = 0;
      if (k.startsWith('ev_')) {
        try { ttl = Math.floor((JSON.parse(props[k]).exp - Date.now()) / 1000); } catch (e) { ttl = -1; }
        if (ttl <= 0) continue;
      }
      await kvPut(c, k, String(props[k]), ttl || undefined);
      kept++;
    }
    await c.query('COMMIT');
    res.status(200).json({ ok: true, counts, props: kept });
  } catch (e) {
    try { await c.query('ROLLBACK'); } catch (_) { /* ignore */ }
    console.error(e);
    res.status(500).json({ ok: false, error: String(e.message || e) });
  } finally {
    c.release();
  }
}
