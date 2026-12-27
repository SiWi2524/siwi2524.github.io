// End-to-end tests of the board hub's server against a real Postgres.
// Run: DATABASE_URL=postgres://... npm test   (uses a throwaway database: it empties every table)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.BOARD_CODE = 'test-board-code';
process.env.CRON_SECRET = 'cron-secret-for-tests';
process.env.DAILY_JOB = 'on';
process.env.MIGRATE_SECRET = 'migrate-secret-for-tests-0123456789abcdef';
delete process.env.RESEND_API_KEY;
delete process.env.GEMINI_KEY;
delete process.env.TASK_SHEET_URL;
delete process.env.TASK_SHEET_SECRET;

const { API, buildFeed, buildIcs, sendBoardReminders } = await import('../lib/hub.js');
const D = await import('../lib/db.js');
const { outbox } = await import('../lib/mail.js');
const { hash_, fmt, niceDate_, addDays_, today_ } = await import('../lib/util.js');
const rpc = (await import('../api/rpc.js')).default;
const migrate = (await import('../api/migrate.js')).default;
const feedApi = (await import('../api/feed.js')).default;
const cronApi = (await import('../api/cron.js')).default;

const q = () => D.db();
const AVI = { name: 'Avi Test', pin: '1234' };
const BEN = { name: 'Ben Test', pin: '5678' };
const GOD = { name: 'Gabe Godol', pin: '9999' };

async function rejects(p, code) {
  await assert.rejects(p, e => { assert.equal(e.message, code); return true; });
}
function fakeRes() {
  const r = { code: 200, headers: {}, body: undefined };
  r.status = c => { r.code = c; return r; };
  r.setHeader = (k, v) => { r.headers[k.toLowerCase()] = v; return r; };
  r.json = b => { r.body = b; return r; };
  r.send = b => { r.body = b; return r; };
  return r;
}

before(async () => {
  await D.ensureSchema();
  const tables = Object.keys(D.TABS).concat(['logins', 'kv']);
  await q().query('TRUNCATE ' + tables.map(D.qi).join(', '));
  const now = String(Date.now());
  await D.putRow(q(), 'members', { id: 'm1', name: 'Avi Test', role: 'Shaliach', email: 'avi@example.com', verified: now, at: now });
  await D.putRow(q(), 'members', { id: 'm2', name: 'Ben Test', role: 'Mazkir', email: 'ben@example.com', verified: '', at: now });
  await D.putRow(q(), 'members', { id: 'm3', name: 'Gabe Godol', role: 'Godol', email: 'gabe@example.com', verified: now, at: now });
  await D.putRow(q(), 'members', { id: 'm4', name: 'Nora New', role: 'Moreh', email: '', verified: '', at: now });
  // PIN rows hashed exactly as Apps Script did, to prove old PINs keep working.
  for (const [id, u] of [['avi-test', AVI], ['ben-test', BEN], ['gabe-godol', GOD]]) {
    const salt = 'salt-' + id;
    await D.putRow(q(), 'logins', { id, name: u.name, pinHash: hash_(u.pin, salt), salt, at: now });
  }
});
after(async () => { await D.db().end(); });

test('date formatting matches the Apps Script patterns', () => {
  assert.equal(niceDate_('2027-01-19'), 'Tuesday, January 19');
  assert.equal(niceDate_('2027-01-19', 'EEE, MMM d'), 'Tue, Jan 19');
  assert.equal(niceDate_('2027-01-09', 'MMM'), 'Jan');
  assert.equal(fmt(new Date('2027-07-04T03:00:00Z'), 'America/Los_Angeles', 'yyyy-MM-dd HH:mm'), '2027-07-03 20:00');
  assert.equal(fmt(new Date('2027-01-02T03:04:05Z'), 'UTC', "yyyyMMdd'T'HHmmss'Z'"), '20270102T030405Z');
  assert.equal(addDays_('2027-02-28', 1), '2027-03-01');
});

test('hash matches Apps Script (SHA-256 of salt|pin, base64)', () => {
  // Known value: base64(sha256("abc|1234"))
  assert.equal(hash_('1234', 'abc'), 'PyoTjPUaWCagwhMIiWVbc0ryteLTMjpADjJs1Qvhvk8=');
});

test('sign-in: right PIN works, wrong PIN fails, 5 misses lock', async () => {
  const d = await API.getAll(AVI, { origin: 'https://example.test' });
  assert.equal(d.me, 'Avi Test');
  assert.equal(d.url, 'https://example.test/api/ics');
  assert.match(d.feed, /^https:\/\/example\.test\/api\/feed\?feed=\w{32,}$/);
  assert.deepEqual(d.joined.sort(), ['Avi Test', 'Ben Test', 'Gabe Godol']);
  assert.equal(d.ai, false);
  assert.ok(Array.isArray(d.tasks) && Array.isArray(d.roster));
  assert.ok(!('logins' in d));
  // name matching ignores case and extra spaces
  assert.equal((await API.getAll({ name: '  avi   TEST ', pin: '1234' })).me, 'Avi Test');
  for (let i = 0; i < 5; i++) await rejects(API.getAll({ name: 'Nora New', pin: '0000' }), 'BAD_LOGIN');
  await rejects(API.getAll({ name: 'Nora New', pin: '0000' }), 'LOCKED');
});

test('tasks: creator is recorded, owner gets an email, only creator or Godol can reassign', async () => {
  outbox.length = 0;
  const id = await API.saveItem(AVI, 'tasks', 't1', { title: 'Book the room', owner: 'Ben Test', due: '2027-01-18', status: 'todo', by: 'Someone Else' }, false);
  assert.equal(id, 't1');
  const t = await D.rowById(q(), 'tasks', 't1');
  assert.equal(t.by, 'Avi Test');
  assert.equal(outbox.length, 1);
  assert.equal(outbox[0].to, 'ben@example.com');
  assert.match(outbox[0].subject, /^New SiWi task: Book the room/);
  assert.match(outbox[0].htmlBody, /Avi gave you a task/);
  // Ben (not creator, not Godol) can't reassign, but can change status.
  await rejects(API.saveItem(BEN, 'tasks', 't1', { owner: 'Avi Test' }, true), 'OWNER_LOCKED');
  await API.saveItem(BEN, 'tasks', 't1', { status: 'doing' }, true);
  assert.equal((await D.rowById(q(), 'tasks', 't1')).status, 'doing');
  assert.equal((await D.rowById(q(), 'tasks', 't1')).owner, 'Ben Test');
  // Godol can reassign.
  await API.saveItem(GOD, 'tasks', 't1', { owner: 'Avi Test' }, true);
  assert.equal((await D.rowById(q(), 'tasks', 't1')).owner, 'Avi Test');
  // Priority is high, low or blank.
  await API.saveItem(AVI, 'tasks', 't1', { priority: 'urgent!!' }, true);
  assert.equal((await D.rowById(q(), 'tasks', 't1')).priority, '');
  // Booleans become yes/blank, unknown fields are dropped, and the logins table can't be written.
  await API.saveItem(AVI, 'agenda', 'a1', { text: 'Budget', meeting: '2027-01-19', done: true, evil: 'x', at: '1' }, false);
  assert.equal((await D.rowById(q(), 'agenda', 'a1')).done, 'yes');
  await rejects(API.saveItem(AVI, 'logins', 'avi-test', { pinHash: 'x' }, true), 'BAD_COLLECTION');
  await rejects(API.saveItem(AVI, '__proto__', 'x', {}, true), 'BAD_COLLECTION');
});

test('comments: need a real task, email owner and creator, only author edits', async () => {
  await API.saveItem(AVI, 'tasks', 't2', { title: 'Flyers', owner: 'Ben Test', status: 'todo' }, false);
  outbox.length = 0;
  await rejects(API.saveItem(BEN, 'comments', 'c0', { task: 'nope', text: 'hi' }, false), 'NO_TASK');
  await rejects(API.saveItem(BEN, 'comments', 'c0', { task: 't2', text: '   ' }, false), 'EMPTY');
  await API.saveItem(BEN, 'comments', 'c1', { task: 't2', text: 'On it' }, false);
  assert.deepEqual(outbox.map(m => m.to), ['avi@example.com']);
  await rejects(API.saveItem(AVI, 'comments', 'c1', { text: 'changed' }, true), 'NOT_YOURS');
  await rejects(API.deleteItem(AVI, 'comments', 'c1'), 'NOT_YOURS');
  await API.deleteItem(GOD, 'comments', 'c1');
  assert.equal(await D.rowById(q(), 'comments', 'c1'), null);
});

test('news: announcement emails everyone else when asked; only the author can delete', async () => {
  outbox.length = 0;
  await API.saveItem(AVI, 'news', 'n1', { text: 'Meeting moved', _notify: true }, false);
  assert.deepEqual(outbox.map(m => m.to).sort(), ['ben@example.com', 'gabe@example.com']);
  await rejects(API.deleteItem(BEN, 'news', 'n1'), 'NOT_YOURS');
  await API.deleteItem(AVI, 'news', 'n1');
});

test('rsvps and check-ins are one per person and always in your own name', async () => {
  const id = await API.saveItem(BEN, 'rsvps', 'whatever', { meeting: '2027-01-19', name: 'Avi Test', status: 'maybe' }, false);
  assert.equal(id, '2027-01-19_ben-test');
  const r = await D.rowById(q(), 'rsvps', id);
  assert.equal(r.name, 'Ben Test');
  assert.equal(r.status, 'yes');
  const c = await API.saveItem(BEN, 'checkins', 'x', { cycle: '2027-01-19', done: 'a', stuck: '' }, false);
  assert.equal(c, '2027-01-19_ben-test');
  await rejects(API.deleteItem(AVI, 'rsvps', id), 'NOT_YOURS');
});

test('members: verified email is locked, only self or Godol sets email, cannot delete yourself', async () => {
  await rejects(API.saveItem(AVI, 'members', 'm1', { email: 'new@example.com' }, true), 'EMAIL_LOCKED');
  await rejects(API.saveItem(AVI, 'members', 'm2', { email: 'x@example.com' }, true), 'NOT_YOURS');
  outbox.length = 0;
  await API.saveItem(BEN, 'members', 'm2', { email: 'ben2@example.com' }, true);
  assert.equal(outbox.length, 1);
  assert.match(outbox[0].subject, /Verify your email/);
  const token = outbox[0].body.match(/\?verify=([a-f0-9]+)/)[1];
  const v = await API.verifyEmail(token);
  assert.deepEqual(v, { name: 'Ben Test', email: 'ben2@example.com' });
  assert.ok((await D.rowById(q(), 'members', 'm2')).verified);
  await rejects(API.verifyEmail(token), 'BAD_LINK');
  await rejects(API.deleteItem(AVI, 'members', 'm1'), 'NOT_SELF');
  // A replace (merge=false) edit of a member keeps the email.
  await API.saveItem(AVI, 'members', 'm1', { name: 'Avi Test', role: 'Shaliach', oneOnOne: '' }, false);
  assert.equal((await D.rowById(q(), 'members', 'm1')).email, 'avi@example.com');
});

test('first-time PIN setup: board code, emailed code, then the PIN works and email is verified', async () => {
  outbox.length = 0;
  await rejects(API.setupPin('Avi Test', 'test-board-code', '1111', ''), 'ALREADY_SET');
  await rejects(API.setupPin('Nobody', 'test-board-code', '1111', 'a@b.co'), 'NOT_ON_BOARD');
  await rejects(API.setupPin('Gabe Godol', 'test-board-code', '12', ''), 'BAD_PIN_FORMAT');
  await D.kvDel(q(), 'fail_nora-new');
  await rejects(API.setupPin('Nora New', 'wrong', '4321', 'nora@example.com'), 'BAD_CODE');
  await rejects(API.setupPin('Nora New', 'test-board-code', '4321', ''), 'NEED_EMAIL');
  const r = await API.setupPin('Nora New', 'test-board-code', '4321', 'nora@example.com');
  assert.deepEqual(r, { pending: true, to: 'n\u2022\u2022\u2022@example.com' });
  await rejects(API.setupPin('Nora New', 'test-board-code', '4321', 'nora@example.com'), 'WAIT');
  const code = outbox[0].subject.match(/(\d{6})$/)[1];
  await rejects(API.getAll({ name: 'Nora New', pin: '4321' }), 'BAD_LOGIN');
  await rejects(API.confirmSetup('Nora New', '000000' === code ? '111111' : '000000'), 'BAD_SETUP_CODE');
  assert.equal(await API.confirmSetup('Nora New', code), 'Nora New');
  const m = await D.rowById(q(), 'members', 'm4');
  assert.equal(m.email, 'nora@example.com');
  assert.ok(m.verified);
  assert.equal((await API.getAll({ name: 'Nora New', pin: '4321' })).me, 'Nora New');
});

test('forgot PIN: code goes only to a verified email and resets the PIN', async () => {
  outbox.length = 0;
  const to = await API.sendResetCode('Avi Test');
  assert.equal(to, 'a\u2022\u2022\u2022@example.com');
  const code = outbox[0].subject.match(/(\d{6})$/)[1];
  await rejects(API.resetPin('Avi Test', code, '1'), 'BAD_PIN_FORMAT');
  assert.equal(await API.resetPin('Avi Test', code, '2468'), 'Avi Test');
  await rejects(API.getAll(AVI), 'BAD_LOGIN');
  AVI.pin = '2468';
  assert.equal((await API.getAll(AVI)).me, 'Avi Test');
  const logins = await D.rows(q(), 'logins');
  assert.equal(logins.filter(l => l.name === 'Avi Test').length, 1);
});

test('votes: ballots stay hidden while open, choices locked after voting, deleting a vote removes ballots', async () => {
  outbox.length = 0;
  await rejects(API.saveItem(AVI, 'votes', 'v0', { question: 'Q', options: 'only one' }, false), 'BAD_OPTIONS');
  await API.saveItem(AVI, 'votes', 'v1', { question: 'Theme?', options: 'Beach\nSnow\nbeach\n=evil' }, false);
  assert.equal((await D.rowById(q(), 'votes', 'v1')).options, 'Beach\nSnow\nevil');
  assert.equal(outbox.length, 3); // Ben, Gabe, Nora
  await rejects(API.saveItem(BEN, 'ballots', 'x', { vote: 'v1', choice: 'Lava' }, false), 'BAD_CHOICE');
  await API.saveItem(BEN, 'ballots', 'x', { vote: 'v1', choice: 'Snow' }, false);
  await API.saveItem(GOD, 'ballots', 'x', { vote: 'v1', choice: 'Beach' }, false);
  let d = await API.getAll(BEN);
  assert.deepEqual(d.ballots.map(b => [b.name, b.choice]).sort(), [['Ben Test', 'Snow'], ['Gabe Godol', '']]);
  await rejects(API.saveItem(BEN, 'votes', 'v1', { status: 'closed' }, true), 'NOT_YOURS');
  await API.saveItem(AVI, 'votes', 'v1', { options: 'A\nB', status: 'closed' }, true);
  assert.equal((await D.rowById(q(), 'votes', 'v1')).options, 'Beach\nSnow\nevil');
  d = await API.getAll(BEN);
  assert.deepEqual(d.ballots.map(b => b.choice).sort(), ['Beach', 'Snow']);
  await rejects(API.saveItem(BEN, 'ballots', 'x', { vote: 'v1', choice: 'Beach' }, false), 'VOTE_CLOSED');
  await API.deleteItem(AVI, 'votes', 'v1');
  assert.equal((await D.rows(q(), 'ballots')).length, 0);
});

test('proposals: only the Godol decides; approval adds the event and emails the proposer', async () => {
  outbox.length = 0;
  await API.saveItem(BEN, 'proposals', 'p1', { name: 'Bowling night', date: '2027-02-05', pitch: 'Fun' }, false);
  assert.deepEqual(outbox.map(m => m.to), ['gabe@example.com']);
  await rejects(API.saveItem(BEN, 'proposals', 'p1', { status: 'approved' }, true), 'GODOL_ONLY');
  outbox.length = 0;
  await API.saveItem(GOD, 'proposals', 'p1', { status: 'approved' }, true);
  const p = await D.rowById(q(), 'proposals', 'p1');
  assert.equal(p.status, 'approved');
  assert.equal(p.event, 'p_p1');
  const e = await D.rowById(q(), 'events', 'p_p1');
  assert.equal(e.name, 'Bowling night');
  assert.equal(e.owner, 'Ben Test');
  assert.deepEqual(outbox.map(m => m.to), ['ben2@example.com']);
  assert.match(outbox[0].subject, /^Approved: Bowling night/);
});

test('resources, attendance and recaps rules', async () => {
  await rejects(API.saveItem(AVI, 'resources', 'r1', { title: 'Form', url: 'javascript:alert(1)' }, false), 'BAD_URL');
  await API.saveItem(AVI, 'resources', 'r1', { title: ' Form ', url: 'https://bbyo.org/x', category: 'Weird' }, false);
  assert.equal((await D.rowById(q(), 'resources', 'r1')).category, 'Other');
  await rejects(API.deleteItem(BEN, 'resources', 'r1'), 'NOT_YOURS');
  await rejects(API.saveItem(AVI, 'attendance', 'x', { event: 'nope', names: 'a' }, false), 'NO_EVENT');
  const id = await API.saveItem(AVI, 'attendance', 'x', { event: 'p_p1', names: 'Sam, sam\nLee' }, false);
  assert.equal(id, 'att_p_p1');
  assert.equal((await D.rowById(q(), 'attendance', id)).names, 'Sam\nLee');
  const rc = await API.saveItem(BEN, 'recaps', 'x', { event: 'p_p1', count: '42 people', went: 'good' }, false);
  assert.equal((await D.rowById(q(), 'recaps', rc)).count, '42');
});

test('feature ideas: emailed to the Godol, only author or Godol can edit', async () => {
  outbox.length = 0;
  await API.saveItem(BEN, 'requests', 'q1', { text: 'Dark mode', _notify: true, status: 'done' }, false);
  assert.equal((await D.rowById(q(), 'requests', 'q1')).status, 'done');
  assert.deepEqual(outbox.map(m => m.to), ['gabe@example.com']);
  await rejects(API.saveItem(AVI, 'requests', 'q1', { text: 'x' }, true), 'NOT_YOURS');
  await API.saveItem(GOD, 'requests', 'q1', { status: '' }, true);
});

test('rows keep their order after edits, like Sheet rows', async () => {
  await API.saveItem(AVI, 'goals', 'g1', { role: 'x', text: 'one' }, false);
  await API.saveItem(AVI, 'goals', 'g2', { role: 'x', text: 'two' }, false);
  await API.saveItem(AVI, 'goals', 'g1', { text: 'one again' }, true);
  assert.deepEqual((await D.rows(q(), 'goals')).map(g => g.id), ['g1', 'g2']);
  await API.saveItem(AVI, 'goals', 'g2', { details: 'more about two' }, true);
  const g2 = await D.rowById(q(), 'goals', 'g2');
  assert.equal(g2.details, 'more about two');
  assert.equal(g2.text, 'two');
});

test('calendar: feed needs the token, ics builds a valid file', async () => {
  const d = await API.getAll(AVI);
  const token = d.feed.split('feed=')[1];
  assert.equal(await buildFeed('x'.repeat(40)), '');
  const f = await buildFeed(token);
  assert.match(f, /^BEGIN:VCALENDAR\r\n/);
  assert.match(f, /SUMMARY:Bowling night/);
  assert.match(f, /UID:m-2027-01-19@boardhub\.siwi2524\.com/);
  const res = fakeRes();
  await feedApi({ query: { feed: 'bad' } }, res);
  assert.equal(res.code, 404);
  const ics = buildIcs({ d: '2027-01-19', k: 'm', r: '1' });
  assert.match(ics, /RRULE:FREQ=WEEKLY;INTERVAL=2/);
  assert.match(buildIcs({ d: '2027-03-01', t: 'Party, with; stuff https://x.y' }), /SUMMARY:Party\\, with\\; stuff\r\nDTSTAMP|SUMMARY:Party\\, with\\; stuff/);
  assert.equal(buildIcs({ d: 'nope' }), '');
});

test('daily job: due-soon email once, Instagram task for the Mazkir', async () => {
  const tomorrow = addDays_(today_(), 1);
  await API.saveItem(AVI, 'tasks', 'due1', { title: 'Send invites', owner: 'Ben Test', due: tomorrow, status: 'todo' }, false);
  await API.saveItem(AVI, 'events', 'ev1', { date: today_(), name: 'Movie night', type: 'event' }, false);
  outbox.length = 0;
  await sendBoardReminders();
  const subjects = outbox.map(m => m.to + ' ' + m.subject);
  assert.ok(subjects.includes('ben2@example.com Due tomorrow: Send invites'), subjects.join('\n'));
  assert.ok(subjects.some(s => s.startsWith('ben2@example.com New SiWi task: Post on Instagram about Movie night')), subjects.join('\n'));
  const ig = await D.rowById(q(), 'tasks', 'ig_ev1');
  assert.equal(ig.owner, 'Ben Test');
  assert.equal(ig.by, 'Board hub');
  outbox.length = 0;
  await sendBoardReminders();
  assert.equal(outbox.filter(m => /^Due tomorrow: Send invites|^New SiWi task: Post on Instagram/.test(m.subject)).length, 0);
});

test('cron endpoint needs the secret', async () => {
  const r1 = fakeRes();
  await cronApi({ headers: {}, query: {} }, r1);
  assert.equal(r1.code, 401);
  const r2 = fakeRes();
  await cronApi({ headers: { authorization: 'Bearer cron-secret-for-tests' }, query: {} }, r2);
  assert.equal(r2.code, 200);
});

test('rpc endpoint: text/plain body like the page sends, unknown functions refused, errors are codes', async () => {
  let res = fakeRes();
  await rpc({ method: 'POST', headers: { host: 'boardhub.siwi2524.com' }, body: JSON.stringify({ fn: 'getAll', args: [AVI] }) }, res);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.data.url, 'https://boardhub.siwi2524.com/api/ics');
  res = fakeRes();
  await rpc({ method: 'POST', headers: {}, body: JSON.stringify({ fn: 'toString', args: [] }) }, res);
  assert.deepEqual(res.body, { ok: false, error: 'BAD_REQUEST' });
  res = fakeRes();
  await rpc({ method: 'POST', headers: {}, body: '{"fn":"getAll","args":[{"name":"Avi Test","pin":"0"}]}' }, res);
  assert.deepEqual(res.body, { ok: false, error: 'BAD_LOGIN' });
  res = fakeRes();
  await rpc({ method: 'POST', headers: {}, body: 'not json' }, res);
  assert.deepEqual(res.body, { ok: false, error: 'SERVER_ERROR' });
});

test('migrate endpoint: needs the secret, replaces tables, keeps PINs, feed token and live verify links', async () => {
  const r0 = fakeRes();
  await migrate({ method: 'POST', headers: { authorization: 'Bearer wrong' }, body: {} }, r0);
  assert.equal(r0.code, 401);
  const salt = 'old-salt';
  const body = {
    tabs: {
      members: [{ id: 'mm1', name: 'Avi Test', role: 'Godol', email: 'avi@example.com', verified: '1', at: '1', extra: 'ignored' }, { id: '', name: 'blank row' }],
      tasks: [{ id: 'tt1', title: 'Old task', owner: 'Avi Test' }, { id: 'tt1', title: 'dupe' }],
      logins: [{ id: 'avi-test', name: 'Avi Test', pinHash: hash_('7777', salt), salt, at: '1' }]
    },
    props: { FEED_TOKEN: 'f'.repeat(40), GEMINI_KEY: 'should-not-copy', reminderSent: '2027-01-19',
      ev_abc: JSON.stringify({ id: 'mm1', email: 'a', exp: Date.now() + 3600e3 }), ev_old: JSON.stringify({ exp: 1 }) }
  };
  const res = fakeRes();
  await migrate({ method: 'POST', headers: { authorization: 'Bearer migrate-secret-for-tests-0123456789abcdef' }, body }, res);
  assert.equal(res.body.ok, true, JSON.stringify(res.body));
  assert.equal(res.body.counts.members, 1);
  assert.equal(res.body.counts.tasks, 1);
  assert.equal(res.body.counts.events, 0);
  assert.equal(res.body.props, 3);
  assert.equal((await API.getAll({ name: 'Avi Test', pin: '7777' })).tasks[0].title, 'Old task');
  assert.equal(await D.kvGet(q(), 'GEMINI_KEY'), null);
  assert.equal(await D.kvGet(q(), 'FEED_TOKEN'), 'f'.repeat(40));
  assert.ok(await D.kvGet(q(), 'ev_abc'));
  assert.equal(await D.kvGet(q(), 'ev_old'), null);
});

test('the daily job is paused unless DAILY_JOB=on', async () => {
  const res = () => ({ status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
  delete process.env.DAILY_JOB;
  try {
    const r = res();
    await cronApi({ headers: { authorization: 'Bearer cron-secret-for-tests' }, query: {} }, r);
    assert.equal(r.code, 200);
    assert.equal(r.body.daily, 'paused');
    assert.match(r.body.result, /^paused/);
  } finally { process.env.DAILY_JOB = 'on'; }
});

test('task sheet: open tasks are copied after each task change, and a failed copy never blocks the save', async () => {
  const U = { name: 'Avi Test', pin: '7777' }, real = globalThis.fetch, sent = [];
  let reply = () => new Response('{"ok":true}');
  globalThis.fetch = async (url, o) => { sent.push({ url, ...JSON.parse(o.body) }); return reply(); };
  try {
    await API.saveItem(U, 'tasks', 'ts0', { title: 'Before setup', status: 'todo' }, false);
    assert.equal(sent.length, 0);
    process.env.TASK_SHEET_URL = 'https://script.google.com/macros/s/x/exec';
    process.env.TASK_SHEET_SECRET = 'sheet-secret';
    await API.saveItem(U, 'tasks', 'ts1', { title: '=IMPORTXML("x")\nnow', owner: 'Avi Test', due: '2027-01-05', priority: 'high', status: 'todo', notes: 'private note' }, false);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].secret, 'sheet-secret');
    assert.deepEqual(sent[0].rows[0], ['ts1', 'IMPORTXML("x") now', 'Avi Test', '2027-01-05', 'high', 'todo']);
    assert.ok(!JSON.stringify(sent[0]).includes('private note'));
    await API.saveItem(U, 'agenda', 'ts-a', { text: 'Not a task', meeting: '2027-01-19' }, false);
    assert.equal(sent.length, 1);
    await API.saveItem(U, 'tasks', 'ts1', { status: 'done' }, true);
    assert.ok(!sent[1].rows.some(r => r[0] === 'ts1'));
    await API.deleteItem(U, 'tasks', 'ts0');
    assert.ok(!sent[2].rows.some(r => r[0] === 'ts0'));
    reply = () => { throw new Error('offline'); };
    assert.equal(await API.saveItem(U, 'tasks', 'ts2', { title: 'Still saved', status: 'todo' }, false), 'ts2');
    assert.equal((await D.rowById(q(), 'tasks', 'ts2')).title, 'Still saved');
    reply = () => new Response('{"ok":false,"error":"BAD_SECRET"}');
    assert.equal(await API.deleteItem(U, 'tasks', 'ts2'), true);
  } finally {
    globalThis.fetch = real;
    delete process.env.TASK_SHEET_URL; delete process.env.TASK_SHEET_SECRET;
  }
});
