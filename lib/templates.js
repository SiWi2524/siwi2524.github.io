// The board hub's emails: the shared card layout and one template per kind of email.
// Copied from the Apps Script version (Code.gs) so the emails look exactly the same.
import { esc_, key_, today_, niceDate_, SITE_URL } from './util.js';

const PAGE_URL = SITE_URL;
const ICON_URL = PAGE_URL + 'icon-192.png';
const FONT_ = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function mailSection_(title, count) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 10px;"><tr>' +
    '<td style="font-size:15px;font-weight:700;letter-spacing:-0.2px;color:#101828;">' + esc_(title) + '</td>' +
    (count === null ? '' : '<td align="right"><span style="display:inline-block;min-width:18px;padding:2px 8px;border-radius:99px;background:#eef1f6;font-size:12px;font-weight:700;color:#667085;text-align:center;">' + count + '</span></td>') +
    '</tr></table>';
}
export function mailRow_(chip, chipColor, title, sub, badge, badgeTone) {
  const tones = { plain: ['#eef1f6', '#344054'], late: ['#fdecec', '#b42318'], ok: ['#e9f7ef', '#067647'] };
  const t = tones[badgeTone] || tones.plain;
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:12px 14px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td class="chip" width="50" valign="middle"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="38" height="38" align="center" valign="middle" bgcolor="' + chipColor + '1f" style="width:38px;height:38px;background:' + chipColor + '1f;border-radius:11px;font-size:12.5px;font-weight:800;color:' + chipColor + ';line-height:1.1;">' + chip + '</td></tr></table></td>' +
    '<td valign="middle"><div style="font-size:15px;line-height:1.35;font-weight:650;color:#101828;">' + esc_(title) + '</div>' +
    (sub ? '<div style="margin-top:3px;font-size:12.5px;line-height:1.4;color:#667085;"><span style="display:inline-block;width:7px;height:7px;border-radius:7px;background:' + chipColor + ';vertical-align:1px;"></span>&nbsp; ' + esc_(sub) + '</div>' : '') + '</td>' +
    (badge ? '<td align="right" valign="middle" style="padding-left:10px;"><span style="display:inline-block;padding:5px 10px;border-radius:99px;background:' + t[0] + ';font-size:12px;font-weight:650;color:' + t[1] + ';white-space:nowrap;">' + esc_(badge) + '</span></td>' : '') +
    '</tr></table></td></tr></table>';
}
export function mailEmpty_(text) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr><td style="border:1px dashed #d5dbe5;border-radius:16px;padding:14px;font-size:14px;color:#667085;">' + esc_(text) + '</td></tr></table>';
}

export function mailShell_(p) {
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>' + esc_(p.title) + '</title>' +
    '<style>@media (max-width:600px){.px{padding-left:22px!important;padding-right:22px!important}.hero{padding:26px 22px 22px!important}.h1{font-size:27px!important}.outer{padding:16px 10px 32px!important}.chip{display:none!important}}</style></head>' +
    '<body style="margin:0;padding:0;background:#eef1f6;font-family:' + FONT_ + ';-webkit-font-smoothing:antialiased;">' +
    '<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">' + esc_(p.preheader) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef1f6" style="background:#eef1f6;"><tr><td class="outer" align="center" style="padding:28px 16px 44px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:584px;">' +
    '<tr><td align="center" style="padding:4px 0 22px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
    '<td valign="middle"><img src="' + ICON_URL + '" width="30" height="30" alt="" style="display:block;border:0;border-radius:9px;"></td>' +
    '<td valign="middle" style="padding-left:10px;font-size:19px;font-weight:700;letter-spacing:-0.4px;color:#16294f;">SiWi Board</td></tr></table></td></tr>' +
    '<tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:24px;border:1px solid #e1e6ef;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    '<tr><td style="padding:8px 8px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    '<td class="hero" bgcolor="#e8eefb" style="background-color:#e8eefb;background-image:linear-gradient(160deg,#dfe7fa 0%,#eef2fc 60%,#f6f8fd 100%);border-radius:18px;padding:30px 32px 26px;">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;"><tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:99px;padding:5px 12px;font-size:12.5px;font-weight:600;color:#16294f;">' + p.pill + '</td></tr></table>' +
    '<h1 class="h1" style="margin:0;font-size:32px;line-height:1.12;font-weight:750;letter-spacing:-1px;color:#101828;">' + p.h1 + '</h1>' +
    '<p style="margin:10px 0 0;font-size:16px;line-height:1.55;color:#344054;">' + p.sub + '</p></td></tr></table></td></tr>' +
    '<tr><td class="px" style="padding:26px 36px 34px;">' + p.body +
    '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 4px;"><tr><td bgcolor="#16294f" style="background-color:#16294f;background-image:linear-gradient(180deg,#23407a 0%,#16294f 100%);border-radius:14px;box-shadow:0 6px 16px -6px rgba(22,41,79,0.55);">' +
    '<a href="' + PAGE_URL + '" style="display:inline-block;padding:15px 26px;font-size:15.5px;font-weight:650;line-height:1.2;color:#ffffff;text-decoration:none;letter-spacing:-0.1px;">Open the board hub&nbsp;&nbsp;&rarr;</a></td></tr></table>' +
    '<p style="margin:14px 0 0;font-size:13px;line-height:1.6;color:#667085;">' + p.note + '</p>' +
    '</td></tr></table></td></tr>' +
    '<tr><td align="center" class="px" style="padding:24px 36px 0;font-size:12.5px;line-height:1.8;color:#667085;">' +
    '<a href="' + PAGE_URL + '" style="color:#344054;text-decoration:none;font-weight:600;">Open the board hub</a><br>' +
    p.footer + '<br><span style="color:#98a2b3;">SiWi AZA #2524 &middot; BBYO</span></td></tr>' +
    '</table></td></tr></table></body></html>';
}

export function resetHtml_(name, code) {
  const box = '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:16px 26px;font-size:34px;font-weight:750;letter-spacing:8px;color:#101828;">' + esc_(code) + '</td></tr></table>';
  return mailShell_({
    title: 'Your SiWi board hub code',
    preheader: 'Your code is ' + code + '. It works for 15 minutes.',
    pill: 'PIN reset',
    h1: 'Here&#39;s your code, ' + esc_(String(name).split(' ')[0]),
    sub: 'Type it on the board hub to choose a new PIN. It works for 15 minutes.',
    body: box,
    note: 'If you didn&#39;t ask for this, you can ignore this email. Your PIN stays the same.',
    footer: 'Sent when someone asks to reset their PIN'
  });
}

export function verifyHtml_(name, email, link) {
  const btn = '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#0e7c66" style="background:#0e7c66;border-radius:14px;"><a href="' + link + '" style="display:inline-block;padding:14px 24px;font-size:15.5px;font-weight:650;color:#ffffff;text-decoration:none;">Verify my email</a></td></tr></table>';
  return mailShell_({
    title: 'Verify your email',
    preheader: 'Confirm ' + email + ' for the SiWi board hub.',
    pill: 'Email check',
    h1: 'Is this you, ' + esc_(String(name).split(' ')[0]) + '?',
    sub: 'Tap the button to confirm ' + esc_(email) + ' is your email on the SiWi board hub. Once it&#39;s verified, it can&#39;t be changed in the hub.',
    body: btn,
    note: 'The link works for 48 hours. If you didn&#39;t expect this email, you can ignore it.',
    footer: 'Sent when someone adds their email to the board hub'
  });
}

export function setupHtml_(name, email, code) {
  const box = '<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:16px 26px;font-size:34px;font-weight:750;letter-spacing:8px;color:#101828;">' + esc_(code) + '</td></tr></table>';
  return mailShell_({
    title: 'Your SiWi board hub code',
    preheader: 'Your code is ' + code + '. It works for 15 minutes.',
    pill: 'Welcome',
    h1: 'Welcome to the board hub, ' + esc_(String(name).split(' ')[0]),
    sub: 'Type this code on the board hub to finish setting up your PIN. It also verifies that ' + esc_(email) + ' is your email.',
    body: box,
    note: 'The code works for 15 minutes. If you didn&#39;t expect this email, you can ignore it.',
    footer: 'Sent when someone sets up their board hub PIN'
  });
}

export function taskHtml_(t, m, me) {
  const one = s => String(s || '').replace(/\s+/g, ' ').trim();
  const first = one(m.name).split(' ')[0], by = one(me), byFirst = by.split(' ')[0];
  const dated = /^\d{4}-\d{2}-\d{2}$/.test(t.due);
  const today = today_();
  const late = dated && t.due < today;
  const chip = dated ? niceDate_(t.due, 'MMM').toUpperCase() + '<br>' + Number(t.due.slice(8)) : '&ndash;';
  const color = late ? '#b42318' : '#16294f';
  let body = mailSection_('Your new task', null);
  const hi = t.priority === 'high';
  body += mailRow_(chip, color, one(t.title), dated ? 'Due ' + niceDate_(t.due, 'EEEE, MMM d') : 'No due date', late ? 'Overdue' : hi ? 'High priority' : 'Open', late || hi ? 'late' : 'plain');
  const notes = String(t.notes || '').trim().slice(0, 1000);
  if (notes) {
    body += '<div style="height:8px;line-height:8px;">&nbsp;</div>' + mailSection_('Notes from ' + byFirst, null) +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:16px 18px;font-size:15px;line-height:1.6;color:#101828;">' +
      esc_(notes).replace(/\r?\n/g, '<br>') + '</td></tr></table>';
  }
  return mailShell_({
    title: 'New SiWi task',
    preheader: one(t.title).slice(0, 90) + ' · ' + (dated ? 'Due ' + niceDate_(t.due, 'EEE, MMM d') : 'No due date'),
    pill: 'New task &middot; ' + esc_(niceDate_(today, 'EEEE, MMM d')),
    h1: esc_(byFirst) + ' gave you a task',
    sub: 'Hi ' + esc_(first) + ', this is on your list in the board hub now.',
    body: body,
    note: 'Mark it done on the Tasks page when it&#39;s finished, and ' + esc_(byFirst) + ' will see it.',
    footer: 'Sent when someone on the board gives you a task'
  });
}

export function newsHtml_(n, author) {
  const first = String(author || '').trim().split(' ')[0];
  const text = esc_(String(n.text || '').trim()).replace(/\r?\n/g, '<br>');
  const today = today_();
  const body = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:18px 20px;font-size:15.5px;line-height:1.6;color:#101828;">' + text + '</td></tr></table>';
  return mailShell_({
    title: 'SiWi board announcement',
    preheader: String(n.text || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    pill: 'Announcement &middot; ' + esc_(niceDate_(today, 'EEEE, MMM d')),
    h1: esc_(first) + ' posted an update',
    sub: 'For the SiWi high board.',
    body: body,
    note: 'You can see every announcement at the top of the board hub.',
    footer: 'Sent when someone on the board posts an announcement'
  });
}

export function requestHtml_(n, author) {
  const first = String(author || '').trim().split(' ')[0];
  const text = esc_(String(n.text || '').trim()).replace(/\r?\n/g, '<br>');
  const today = today_();
  const body = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:18px 20px;font-size:15.5px;line-height:1.6;color:#101828;">' + text + '</td></tr></table>';
  return mailShell_({
    title: 'New feature idea for the board hub',
    preheader: String(n.text || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    pill: 'Feature idea &middot; ' + esc_(niceDate_(today, 'EEEE, MMM d')),
    h1: esc_(first) + ' has an idea for the hub',
    sub: 'Sent from the Feature ideas page.',
    body: body,
    note: 'Every idea is on the Feature ideas page, where you can mark it built.',
    footer: 'Sent to the Godol when someone suggests a feature'
  });
}

export function boxHtml_(text) {
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:16px 18px;font-size:15px;line-height:1.6;color:#101828;">' +
    esc_(String(text || '').trim().slice(0, 2000)).replace(/\r?\n/g, '<br>') + '</td></tr></table>';
}

export function proposalHtml_(p, title, h1, sub, note, footer) {
  let body = mailSection_('The event', null) +
    mailRow_(niceDate_(p.date, 'MMM').toUpperCase() + '<br>' + Number(p.date.slice(8)), '#16294f', p.name, niceDate_(p.date, 'EEEE, MMM d') + (p.by ? ' · Proposed by ' + p.by : ''),
      p.status === 'approved' ? 'Approved' : p.status === 'declined' ? 'Not this time' : 'Waiting', p.status === 'approved' ? 'ok' : p.status === 'declined' ? 'late' : 'plain');
  if (p.pitch) body += '<div style="height:8px;line-height:8px;">&nbsp;</div>' + mailSection_('The pitch', null) + boxHtml_(p.pitch);
  return mailShell_({ title: title, preheader: String(p.name || '').slice(0, 100), pill: 'Event proposal &middot; ' + esc_(niceDate_(today_(), 'EEEE, MMM d')), h1: h1, sub: sub, body: body, note: note, footer: footer });
}

export function commentHtml_(c, t, author, m) {
  const one = s => String(s || '').replace(/\s+/g, ' ').trim();
  const first = one(m.name).split(' ')[0], byFirst = one(author).split(' ')[0];
  const today = today_();
  const dated = /^\d{4}-\d{2}-\d{2}$/.test(t.due), late = dated && t.due < today && t.status !== 'done';
  const chip = dated ? niceDate_(t.due, 'MMM').toUpperCase() + '<br>' + Number(t.due.slice(8)) : '&ndash;';
  let body = mailSection_('The task', null) +
    mailRow_(chip, late ? '#b42318' : '#16294f', one(t.title), (t.owner ? one(t.owner) + ' · ' : '') + (dated ? 'Due ' + niceDate_(t.due, 'EEEE, MMM d') : 'No due date'),
      t.status === 'done' ? 'Done' : late ? 'Overdue' : t.priority === 'high' ? 'High priority' : 'Open', t.status === 'done' ? 'ok' : late || t.priority === 'high' ? 'late' : 'plain');
  body += '<div style="height:8px;line-height:8px;">&nbsp;</div>' + mailSection_(byFirst + ' wrote', null) +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#fbfcfe" style="background:#fbfcfe;border:1px solid #e4e8ef;border-radius:16px;padding:16px 18px;font-size:15px;line-height:1.6;color:#101828;">' +
    esc_(String(c.text || '').trim().slice(0, 2000)).replace(/\r?\n/g, '<br>') + '</td></tr></table>';
  return mailShell_({
    title: 'New comment on a SiWi task',
    preheader: one(c.text).slice(0, 120),
    pill: 'Comment &middot; ' + esc_(niceDate_(today, 'EEEE, MMM d')),
    h1: esc_(byFirst) + ' commented on a task',
    sub: 'Hi ' + esc_(first) + ', there&#39;s an update on &ldquo;' + esc_(one(t.title).slice(0, 80)) + '&rdquo;.',
    body: body,
    note: 'Open the task on the Tasks page to read every comment or answer.',
    footer: 'Sent when someone comments on a task you own or made'
  });
}

export function dueHtml_(list, m) {
  const one = s => String(s || '').replace(/\s+/g, ' ').trim();
  const first = one(m.name).split(' ')[0];
  const tomorrow = list[0].due;
  let body = mailSection_('Due tomorrow', list.length);
  list.forEach(t => {
    const chip = niceDate_(t.due, 'MMM').toUpperCase() + '<br>' + Number(t.due.slice(8));
    const hi = t.priority === 'high';
    body += mailRow_(chip, hi ? '#b42318' : '#16294f', one(t.title), (t.by && key_(t.by) !== key_(m.name) ? 'From ' + one(t.by) : 'Your task') + (t.status === 'doing' ? ' · In progress' : ''), hi ? 'High priority' : 'Due tomorrow', hi ? 'late' : 'plain');
  });
  return mailShell_({
    title: 'SiWi task due tomorrow',
    preheader: list.length === 1 ? one(list[0].title).slice(0, 100) + ' is due tomorrow' : list.length + ' tasks are due tomorrow',
    pill: 'Due ' + esc_(niceDate_(tomorrow, 'EEEE, MMM d')),
    h1: list.length === 1 ? 'A task is due tomorrow' : list.length + ' tasks are due tomorrow',
    sub: 'Hi ' + esc_(first) + ', here&#39;s what&#39;s on your list for ' + esc_(niceDate_(tomorrow, 'EEEE')) + '.',
    body: body,
    note: 'Mark a task done on the Tasks page when it&#39;s finished, or change its date if plans moved.',
    footer: 'Sent the day before a task you own is due'
  });
}
