// Turns a VIP movement list (Excel, CSV or pasted text) into visits, and says clearly which rows it could not read.
import { isDate, iso } from './time.js';
import { excelDate, excelTime } from './sheet.js';
const HEAD = { date: /^(date|day|dt|date of (travel|movement))$/, time: /^(time|sta|std|eta|etd|timing|hours|arr time|dep time|schedule)/, name: /(name|vip|guest|dignitary)/, post: /(designation|post|title|rank|position)/, org: /(organi[sz]ation|ministry|department|company|office)/, flight: /(flight|flt)/, dir: /(arr|dep|movement|type|direction)/, party: /(pax|party|people|persons|no\.? of|accompan|count)/ };
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], two = n => String(n).padStart(2, '0');
export function readDate(v, now) {
  if (typeof v === 'number') return v > 40000 && v < 60000 ? excelDate(v) : null; const s = String(v || '').trim().toLowerCase(); if (!s) return null; if (s === 'today') return iso(now); let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s), y, mo, d;
  if (m) [, y, mo, d] = m; else if ((m = /^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})/.exec(s))) [, d, mo, y] = m; else if ((m = /^(\d{1,2})(?:st|nd|rd|th)?[-/ .]*([a-z]{3})[a-z]*[-/ ,.]*(\d{2,4})?/.exec(s))) { d = m[1]; mo = MON.indexOf(m[2]) + 1; y = m[3] || iso(now).slice(0, 4); } else return null;
  if (String(y).length === 2) y = '20' + y; const r = `${y}-${two(mo)}-${two(d)}`; return isDate(r) && +r.slice(8) === +d ? r : null;
}
export function readTime(v) {
  if (typeof v === 'number') return v < 1 || v > 40000 ? excelTime(v) : v < 2400 ? readTime(String(v).padStart(4, '0')) : null; const m = /^(\d{1,2})[:.h ]?(\d{2})?\s*(am|pm|hrs?|hours)?/i.exec(String(v || '').trim()); if (!m) return null; let h = +m[1]; const n = +(m[2] || 0), a = (m[3] || '').toLowerCase(); if (!m[2] && !/am|pm/.test(a)) return null; if (a === 'pm' && h < 12) h += 12; if (a === 'am' && h === 12) h = 0; return h < 24 && n < 60 ? `${two(h)}:${two(n)}` : null;
}
export function readVipList(rows, { now = Date.now(), date } = {}) {
  const hi = rows.findIndex(r => r.filter(c => Object.values(HEAD).some(p => p.test(String(c).toLowerCase().trim()))).length >= 2), heads = hi < 0 ? [] : rows[hi].map(c => String(c).toLowerCase().trim()), at = {};
  if (hi < 0) return { good: [], bad: [], error: 'We could not find the headings. The first row should name the columns: Date, Time, Name, Flight.' };
  for (const k of ['date', 'time', 'flight', 'post', 'org', 'party', 'dir', 'name']) { const i = heads.findIndex((h, j) => HEAD[k].test(h) && !Object.values(at).includes(j)); if (i >= 0) at[k] = i; }
  if (at.name == null || at.time == null) return { good: [], bad: [], error: `The list needs a ${at.name == null ? 'Name' : 'Time'} column.` };
  const good = [], bad = []; rows.slice(hi + 1).forEach((r, i) => {
    const g = k => at[k] == null ? '' : r[at[k]] ?? '', name = String(g('name')).replace(/\s+/g, ' ').trim(), row = hi + i + 2; if (!name && !String(g('time')).trim()) return; const d = at.date == null || g('date') === '' ? date || null : readDate(g('date'), now), t = readTime(g('time'));
    const why = !name ? 'No name' : !d ? `Cannot read the date “${g('date')}”` : !t ? `Cannot read the time “${g('time')}”` : ''; if (why) return bad.push({ row, name: name || '(empty)', why }); good.push({ row, date: d, time: t, name: name.slice(0, 80), post: String(g('post')).trim(), org: String(g('org')).trim(), flight: String(g('flight')).trim(), dir: /dep|out/i.test(String(g('dir'))) ? 'departure' : 'arrival', party: Math.max(1, parseInt(g('party'), 10) || 1) });
  }); return { good, bad };
}
export const SAMPLE_LIST = now => [['Date', 'Time', 'Name', 'Designation', 'Organisation', 'Flight', 'Arrival/Departure', 'No. of persons'], [iso(now + 864e5), '09:40', 'Smt. Justice M. Subbaiah', 'High Court judge (retired)', '', '6E 331', 'Arrival', 2], [iso(now + 864e5), '11:15', 'Shri D. Rathi', 'Chairperson', 'Textile Exporters Forum', 'AI 547', 'Departure', 1], [iso(now + 864e5), '16:05', 'Dr. Naina Kapadia', 'Director', 'Coastal Research Institute', '6E 7128', 'Arrival', 3], [iso(now + 864e5), 'evening', 'Shri Tarun Bhalla', 'Consultant', '', 'IX 2904', 'Arrival', 1]];
