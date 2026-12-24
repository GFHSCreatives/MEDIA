// Dates and times are always India Standard Time, whatever clock the phone or server uses.
export const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, IST = 330 * MIN;
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const two = n => String(n).padStart(2, '0');

export const iso = t => new Date(t + IST).toISOString().slice(0, 10);           // 2026-12-24
export const at = (d, hm = '00:00') => Date.parse(`${d}T${hm}:00Z`) - IST;        // that IST moment, in ms
export const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const range = (a, b) => Array.from({ length: Math.max(0, daysBetween(a, b) + 1) }, (_, i) => addDays(a, i));
export const dow = d => new Date(d + 'T00:00:00Z').getUTCDay();                   // 0 is Sunday
export const monday = d => addDays(d, -((dow(d) + 6) % 7));
export const monthOf = d => d.slice(0, 7);
export const monthDays = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
export const addMonths = (m, n) => { const d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)); return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}`; };
export const monthRange = m => range(m + '-01', `${m}-${two(monthDays(m))}`);

export const clock = t => new Date(t + IST).toISOString().slice(11, 16);
export const day = d => `${+d.slice(8, 10)} ${M[+d.slice(5, 7) - 1].slice(0, 3)}`;
export const dayFull = d => `${day(d)} ${d.slice(0, 4)}`;
export const weekday = (d, short) => short ? D[dow(d)].slice(0, 3) : D[dow(d)];
export const monthName = m => `${M[+m.slice(5, 7) - 1]} ${m.slice(0, 4)}`;
export const stamp = t => `${dayFull(iso(t))}, ${clock(t)}`;
export const when = (t, now = Date.now()) => iso(t) === iso(now) ? clock(t) : `${day(iso(t))}, ${clock(t)}`;
export const span = ms => { const m = Math.round(Math.abs(ms) / MIN); return m < 60 ? `${m} min` : m < 48 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} days`; };
export const isDate = s => { const t = /^\d{4}-\d{2}-\d{2}$/.test(s || '') ? Date.parse(s + 'T00:00:00Z') : NaN; return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s; };
