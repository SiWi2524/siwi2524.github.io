// Small helpers shared by the board hub's server code.
// Ported from the Apps Script version (Code.gs); behavior is kept the same.
import crypto from 'node:crypto';

export const LA = 'America/Los_Angeles';
export const SITE_URL = (process.env.SITE_URL || 'https://boardhub.siwi2524.com/').replace(/\/?$/, '/');

export const key_ = name => String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const slug_ = name => key_(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
export const one = s => String(s || '').replace(/\s+/g, ' ').trim();
export const firstName = s => one(s).split(' ')[0];

// SHA-256 of "salt|pin", base64. Same as Apps Script's hash_, so PINs carry over.
export function hash_(pin, salt) {
  return crypto.createHash('sha256').update(String(salt) + '|' + String(pin), 'utf8').digest('base64');
}

export const uuid = () => crypto.randomUUID();
export const hex = n => crypto.randomBytes(Math.ceil(n / 2)).toString('hex').slice(0, n);
export const sixDigits = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0');

// Constant-time compare for secrets and hashes.
export function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const okMail_ = e => EMAIL_RE.test(String(e || '').trim());
export const okDate_ = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));

export const esc_ = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- dates ----------
// fmt(date, timeZone, pattern) understands the Java-style patterns the Apps Script
// code used: yyyy MMMM MMM MM M dd d EEEE EEE HH mm ss, and 'quoted' literals.
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function partsIn(date, tz) {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23', weekday: 'long'
  });
  const p = {};
  f.formatToParts(date).forEach(x => { p[x.type] = x.value; });
  return { y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second, wd: DAYS.indexOf(p.weekday) };
}

export function fmt(date, tz, pattern) {
  const p = partsIn(date, tz), pad = n => String(n).padStart(2, '0');
  const T = { yyyy: String(p.y), MMMM: MONTHS[p.mo - 1], MMM: MONTHS[p.mo - 1].slice(0, 3), MM: pad(p.mo), M: String(p.mo),
    dd: pad(p.d), d: String(p.d), EEEE: DAYS[p.wd], EEE: DAYS[p.wd].slice(0, 3), HH: pad(p.h), mm: pad(p.mi), ss: pad(p.s) };
  return pattern.replace(/'([^']*)'|yyyy|MMMM|MMM|MM|M|dd|d|EEEE|EEE|HH|mm|ss/g, (m, lit) => (lit !== undefined ? lit : T[m]));
}

export const today_ = () => fmt(new Date(), LA, 'yyyy-MM-dd');
export function addDays_(d, n) {
  const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n);
  return fmt(t, 'UTC', 'yyyy-MM-dd');
}
export const niceDate_ = (d, f) => fmt(new Date(d + 'T12:00:00Z'), 'UTC', f || 'EEEE, MMMM d');
