// Sends the reports people asked for by email, at the time they chose.
import { REPORTS, report, reportPdf, reportXlsx, fileName } from '../public/core/reports.js';
import { at, iso, addDays, addMonths, monday, monthOf, range, MIN } from '../public/core/time.js';
export async function mailer(env) { if (!env.SMTP_HOST) return null; const m = (await import('nodemailer')).default, port = +(env.SMTP_PORT || 465); return m.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }, connectionTimeout: 15000, socketTimeout: 30000 }); }
// The moment this schedule should last have gone out
export const slot = (s, now) => { const d = iso(now), day = s.every === 'daily' ? d : s.every === 'weekly' ? monday(d) : `${monthOf(d)}-01`, t = at(day, s.hour); return t <= now ? t : at(s.every === 'daily' ? addDays(day, -1) : s.every === 'weekly' ? addDays(day, -7) : `${addMonths(monthOf(d), -1)}-01`, s.hour); };
export function pieces(S, s, t, now) {
  const d = iso(t), per = REPORTS[s.report].per, aps = [s.ap], [from, to] = s.every === 'daily' ? (s.hour < '12:00' ? [addDays(d, -1), addDays(d, -1)] : [d, d]) : s.every === 'weekly' ? [addDays(d, -7), addDays(d, -1)] : [`${addMonths(monthOf(d), -1)}-01`, addDays(`${monthOf(d)}-01`, -1)];
  if (per === 'day' && s.every === 'monthly' && s.report === 'attendance') return [report(S, 'muster', { aps, m: monthOf(from) }, now)];
  if (per === 'day') return range(from, to).map(x => report(S, s.report, { aps, from: x, to: x }, now));
  return [report(S, s.report, per === 'month' ? { aps, m: monthOf(from) } : { aps, from, to }, now)];
}
const tries = new Map();
export async function sendDue({ S, mail, env, act, now = Date.now() }) {
  let n = 0; for (const s of Object.values(S.schedules)) {
    if (!s.on || S.airports[s.ap]?.status !== 'live') continue; const t = slot(s, now); if ((s.last || 0) >= t) continue; const w = tries.get(s.id); if (w?.t === t && now < w.next) continue;
    const l = pieces(S, s, t, now), subject = `${l[0].title}: ${l.length > 1 ? `${l[0].sub} and ${l.length - 1} more days` : l[0].sub}`; let why = mail ? '' : 'The mail account is not connected';
    if (mail) try { await mail.sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to: s.to, subject, text: `Please find attached: ${subject}.\n\nThis message is sent automatically by ${S.setup.main.company}, ${S.setup.main.division}.`, attachments: l.flatMap(r => [{ filename: fileName(r, 'pdf'), content: Buffer.from(reportPdf(S, r, now)), contentType: 'application/pdf' }, { filename: fileName(r, 'xlsx'), content: Buffer.from(reportXlsx(r)) }]) }); }
    catch (e) { const c = (w?.t === t ? w.n : 0) + 1; tries.set(s.id, { t, n: c, next: now + 5 * MIN }); if (c < 3) continue; why = `The mail server refused it: ${String(e.message).slice(0, 160)}`; }
    tries.delete(s.id); await act('system.mail', { id: s.id, t, subject, to: s.to, sent: !why, why }); n++;
  } return n;
}
