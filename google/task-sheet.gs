// Runs inside the private "SiWi tasks" Google Sheet (Extensions > Apps Script).
// 1. Paste this file in, pick setup, and press Run. The secret is then in Project Settings > Script Properties,
//    as SECRET. It goes into Vercel as TASK_SHEET_SECRET.
// 2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
//    Its address is TASK_SHEET_URL in Vercel. Without the secret, that address does nothing.
const TAB = 'Tasks', HEAD = ['id', 'title', 'owner', 'due', 'priority', 'status'];

function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) props.setProperty('SECRET', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  props.setProperty('SHEET_ID', SpreadsheetApp.getActiveSpreadsheet().getId());
  write_([], 0);
  console.log('Ready. The secret is in Project Settings > Script Properties.');
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents), props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('SECRET');
    if (!secret || body.secret !== secret) return reply_({ ok: false, error: 'BAD_SECRET' });
    if (!Array.isArray(body.rows) || !(body.at > 0)) return reply_({ ok: false, error: 'BAD_REQUEST' });
    const lock = LockService.getScriptLock();
    lock.waitLock(5000);
    try {
      if (body.at < Number(props.getProperty('LAST') || 0)) return reply_({ ok: true, skipped: true });
      write_(body.rows, body.at);
      props.setProperty('LAST', String(body.at));
    } finally { lock.releaseLock(); }
    return reply_({ ok: true });
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: 'SCRIPT_ERROR' });
  }
}

// Column H holds when the hub last sent the list.
function write_(rows, at) {
  const book = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID'));
  const sheet = book.getSheetByName(TAB) || book.insertSheet(TAB);
  const all = [HEAD].concat(rows.map(r => HEAD.map((_, i) => String(r[i] == null ? '' : r[i]))));
  const old = sheet.getLastRow();
  if (sheet.getMaxRows() < all.length) sheet.insertRowsAfter(sheet.getMaxRows(), all.length - sheet.getMaxRows());
  sheet.getRange(1, 1, all.length, HEAD.length).setNumberFormat('@').setValues(all);
  if (old > all.length) sheet.getRange(all.length + 1, 1, old - all.length, HEAD.length).clearContent();
  sheet.getRange('H1:H2').setNumberFormat('@').setValues([['updated'], [at ? new Date(at).toISOString() : '']]);
  SpreadsheetApp.flush();
}

function reply_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
