// Sends the board hub's emails through Resend (https://resend.com).
// With no RESEND_API_KEY set (local tests), emails are kept in `outbox` instead of sent.
export const outbox = [];

export async function sendMail({ to, subject, body, htmlBody }) {
  to = String(to || '').trim();
  if (!to) return false;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    outbox.push({ to, subject, body, htmlBody });
    return true;
  }
  const from = process.env.MAIL_FROM || 'SiWi board hub <hub@boardhub.siwi2524.com>';
  const replyTo = process.env.MAIL_REPLY_TO || undefined;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text: body, html: htmlBody, reply_to: replyTo })
  });
  if (!r.ok) throw new Error('MAIL_FAIL ' + r.status + ' ' + (await r.text()).slice(0, 300));
  return true;
}
