// Copies the open tasks to a private Google Sheet, so Avi's phone widget can read them
// without a PIN. One way only: nothing typed in the sheet comes back to the hub.
// The sheet's script is google/task-sheet.gs. Off unless both settings below are set.
import * as D from './db.js';
import { one, okDate_ } from './util.js';

const WAIT_MS = 6000, MAX_ROWS = 300;
// Text that starts like a formula loses those characters, so the sheet never runs it.
const text = (s, n) => one(s).replace(/^[=+\-@\s]+/, '').slice(0, n);
const rank = t => (t.priority === 'high' ? '0' : t.priority === 'low' ? '2' : '1') + (okDate_(t.due) ? t.due : '9');

export function sheetRows(tasks) {
  return tasks.filter(t => t.status !== 'done')
    .sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : (Number(a.at) || 0) - (Number(b.at) || 0)))
    .slice(0, MAX_ROWS)
    .map(t => [text(t.id, 80), text(t.title, 200), text(t.owner, 80), okDate_(t.due) ? t.due : '', text(t.priority, 10), text(t.status, 20) || 'todo']);
}

// Sends the whole list each time, so one missed copy is put right by the next.
export async function syncTaskSheet() {
  const url = process.env.TASK_SHEET_URL || '', secret = process.env.TASK_SHEET_SECRET || '';
  if (!url || !secret) return 'off';
  if (!url.startsWith('https://script.google.com/')) throw new Error('TASK_SHEET_URL must start with https://script.google.com/');
  const at = Date.now(); // taken before the read: the script drops a copy older than the one it has
  const rows = sheetRows(await D.rows(D.db(), 'tasks'));
  const r = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, at, rows }), signal: AbortSignal.timeout(WAIT_MS)
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.ok !== true) throw new Error('TASK_SHEET ' + r.status + ' ' + ((j && j.error) || 'bad reply'));
  return 'sent';
}
