// Postgres (Neon) storage for the board hub. One table per former Sheet tab,
// every column text, plus "logins" and a small key-value table ("kv") that
// replaces Apps Script's CacheService (with expiry) and Script Properties (without).
import pg from 'pg';

export const TABS = {
  members:  ['id', 'name', 'role', 'oneOnOne', 'at', 'email', 'verified'],
  tasks:    ['id', 'title', 'owner', 'due', 'status', 'by', 'at', 'notes', 'meeting', 'priority'],
  agenda:   ['id', 'text', 'meeting', 'done', 'by', 'at'],
  checkins: ['id', 'cycle', 'name', 'done', 'stuck', 'at'],
  events:   ['id', 'date', 'name', 'type', 'owner', 'note', 'at', 'location', 'bbyo'],
  notes:    ['id', 'meeting', 'text', 'by', 'at'],
  rsvps:    ['id', 'meeting', 'name', 'status', 'at'],
  checklist: ['id', 'event', 'text', 'done', 'owner', 'by', 'at'],
  news:     ['id', 'text', 'by', 'at'],
  prospects: ['id', 'name', 'grade', 'school', 'contact', 'owner', 'status', 'events', 'last', 'notes', 'by', 'at'],
  budget:   ['id', 'date', 'kind', 'amount', 'what', 'category', 'event', 'who', 'status', 'by', 'at'],
  goals:    ['id', 'role', 'text', 'done', 'by', 'at', 'details'],
  handbook: ['id', 'role', 'text', 'by', 'at'],
  requests: ['id', 'text', 'by', 'status', 'at'],
  comments: ['id', 'task', 'text', 'by', 'at'],
  votes: ['id', 'question', 'options', 'closes', 'status', 'by', 'at'],
  ballots: ['id', 'vote', 'name', 'choice', 'at'],
  proposals: ['id', 'name', 'date', 'pitch', 'status', 'by', 'at', 'event'],
  attendance: ['id', 'event', 'names', 'by', 'at'],
  resources: ['id', 'title', 'url', 'category', 'note', 'by', 'at'],
  recaps: ['id', 'event', 'went', 'count', 'change', 'by', 'at'],
  roster: ['id', 'name', 'grade', 'by', 'at']
};
export const LOGINS = ['id', 'name', 'pinHash', 'salt', 'at'];
const ALL = Object.assign({}, TABS, { logins: LOGINS });

export const qi = s => '"' + String(s).replace(/"/g, '""') + '"';
function head(col) {
  const h = ALL[col];
  if (!h) throw new Error('BAD_COLLECTION');
  return h;
}

let pool;
export function db() {
  if (!pool) {
    const cs = process.env.DATABASE_URL;
    if (!cs) throw new Error('NO_DATABASE');
    pool = new pg.Pool({ connectionString: cs, max: 3, idleTimeoutMillis: 10000 });
  }
  return pool;
}

// Runs fn(client) in one transaction that holds the board-wide lock, like LockService did.
export async function withLock(fn) {
  const c = await db().connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(2524)');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    try { await c.query('ROLLBACK'); } catch (_) { /* already failed */ }
    throw e;
  } finally {
    c.release();
  }
}

export function schemaSql() {
  const t = Object.keys(ALL).map(col =>
    'CREATE TABLE IF NOT EXISTS ' + qi(col) + ' (seq bigserial, ' +
    ALL[col].map(k => qi(k) + (k === 'id' ? ' text PRIMARY KEY' : " text NOT NULL DEFAULT ''")).join(', ') + ');');
  // Columns added after a table was first made.
  for (const col of Object.keys(ALL)) for (const k of ALL[col]) if (k !== 'id')
    t.push('ALTER TABLE ' + qi(col) + ' ADD COLUMN IF NOT EXISTS ' + qi(k) + " text NOT NULL DEFAULT '';");
  t.push('CREATE TABLE IF NOT EXISTS kv (k text PRIMARY KEY, v text NOT NULL, exp bigint);');
  return t.join('\n');
}
export const ensureSchema = (q = db()) => q.query(schemaSql());

// ---------- rows ----------
// Rows come back in the order they were first added, as plain objects of strings.
export async function rows(q, col) {
  const h = head(col);
  const r = await q.query('SELECT ' + h.map(qi).join(', ') + ' FROM ' + qi(col) + " WHERE id <> '' ORDER BY seq");
  return r.rows;
}

export async function rowById(q, col, id) {
  const h = head(col);
  const r = await q.query('SELECT ' + h.map(qi).join(', ') + ' FROM ' + qi(col) + ' WHERE id = $1', [String(id)]);
  return r.rows[0] || null;
}

// Writes a whole row: inserts it, or replaces it in place (keeping its position).
export async function putRow(q, col, o) {
  const h = head(col);
  const vals = h.map(k => (o[k] == null ? '' : String(o[k])));
  await q.query(
    'INSERT INTO ' + qi(col) + ' (' + h.map(qi).join(', ') + ') VALUES (' + h.map((_, i) => '$' + (i + 1)).join(', ') + ') ' +
    'ON CONFLICT (id) DO UPDATE SET ' + h.slice(1).map(k => qi(k) + ' = EXCLUDED.' + qi(k)).join(', '),
    vals);
}

export async function setField(q, col, id, k, v) {
  if (head(col).indexOf(k) < 1) throw new Error('BAD_FIELD');
  await q.query('UPDATE ' + qi(col) + ' SET ' + qi(k) + ' = $1 WHERE id = $2', [String(v == null ? '' : v), String(id)]);
}

export async function delRow(q, col, id) {
  head(col);
  await q.query('DELETE FROM ' + qi(col) + ' WHERE id = $1', [String(id)]);
}

// Every tab in one round trip, for getAll.
export async function allTabs(q) {
  const parts = Object.keys(TABS).map(col =>
    "(SELECT coalesce(json_agg(json_build_object(" + TABS[col].map(k => "'" + k + "', t." + qi(k)).join(', ') +
    ") ORDER BY t.seq), '[]'::json) FROM " + qi(col) + " t WHERE t.id <> '') AS " + qi(col));
  const r = await q.query('SELECT ' + parts.join(', '));
  return r.rows[0];
}

// ---------- kv: cache entries (with ttl) and saved settings (no ttl) ----------
export async function kvGet(q, k) {
  const r = await q.query('SELECT v FROM kv WHERE k = $1 AND (exp IS NULL OR exp > $2)', [k, Date.now()]);
  return r.rows[0] ? r.rows[0].v : null;
}
export async function kvPut(q, k, v, ttlSeconds) {
  const exp = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
  await q.query('INSERT INTO kv (k, v, exp) VALUES ($1, $2, $3) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, exp = EXCLUDED.exp', [k, String(v), exp]);
  if (Math.random() < 0.05) await q.query('DELETE FROM kv WHERE exp IS NOT NULL AND exp < $1', [Date.now()]);
}
export async function kvDel(q, k) {
  await q.query('DELETE FROM kv WHERE k = $1', [k]);
}
