// Calculations only. Nothing in this file changes a record.
import { MIN, HOUR, DAY, iso, at, addDays, dow, range, monthDays, monthRange, daysBetween, addMonths, monthOf } from './time.js';
import { SHIFTS, SERVICES, ZONES, KYC, LEAVES, DOC_TYPES } from './reference.js';

export const all = (S, c) => Object.values(S[c]);
export const cfg = S => S.setup.main;
export const works = c => c === 'M' || c === 'A' || c === 'N' || c === 'G';
export const live = S => all(S, 'airports').filter(a => a.status === 'live');
export const crew = (S, ap) => all(S, 'staff').filter(s => (!ap || s.ap === ap) && s.status === 'active');
const pct = (a, b) => b ? 100 * a / b : null;

/* ---------- place ---------- */
export function metres(a, b) {
  const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
  return Math.round(12742000 * Math.asin(Math.sqrt(x)));
}
export const inside = (airport, p) => metres(airport, p) <= airport.radius + Math.min(p.acc || 0, 150);
const centre = z => { const [x, y, w, h] = ZONES[z].r; return [x + w / 2, y + h / 2]; };
export const walk = (a, b) => { const [x, y] = centre(a), [p, q] = centre(b); return Math.hypot(x - p, (y - q) * .6); };

/* ---------- roster ---------- */
export function shift(S, s, d) {
  const o = S.roster[`${s.id}|${d}`], c = o ? o.c : !s.shift || (s.joined && d < s.joined) || (s.left && d > s.left) || dow(d) === s.off ? 'O' : s.shift;
  if (!works(c)) return { c, n: SHIFTS[c].n, kind: o?.kind };
  const b = o?.s || SHIFTS[c].s, e = o?.e || SHIFTS[c].e;
  return { c, n: SHIFTS[c].n, s: b, e, start: at(d, b), end: at(e <= b ? addDays(d, 1) : d, e) };
}
const slot = h => h.c === 'G' ? (h.s < '12:00' ? 'M' : h.s < '20:00' ? 'A' : 'N') : h.c;   // a general shift counts toward the shift it starts in
export const onShift = (S, ap, d, c) => crew(S, ap).filter(s => { const h = shift(S, s, d); return works(h.c) && slot(h) === c; });
export function gaps(S, airport, from, to) {
  return range(from, to).flatMap(d => ['M', 'A', 'N'].map(c => ({ d, c, need: airport.min[c], have: onShift(S, airport.id, d, c).length })).filter(g => g.have < g.need));
}
const rested = (S, s, d, c) => !(c === 'M' && shift(S, s, addDays(d, -1)).c === 'N') && !(c === 'N' && shift(S, s, addDays(d, 1)).c === 'M');
export const load = (S, s, monday) => range(monday, addDays(monday, 6)).filter(d => works(shift(S, s, d).c)).length;
export function restBreaks(S, ap, monday) {
  return crew(S, ap).flatMap(s => {
    const days = range(monday, addDays(monday, 6)), out = days.filter(d => shift(S, s, d).c === 'M' && shift(S, s, addDays(d, -1)).c === 'N').map(d => ({ s, d, k: 'rest' }));
    return days.every(d => works(shift(S, s, d).c)) ? [...out, { s, k: 'off' }] : out;
  });
}
// People who could cover a shift: off that day, rested, and still left with a weekly off
export function covers(S, ap, d, c, monday) {
  return crew(S, ap).filter(s => shift(S, s, d).c === 'O' && load(S, s, monday) < 6 && rested(S, s, d, c) && passOk(s, d)).sort((a, b) => load(S, a, monday) - load(S, b, monday));
}
// What to change so every shift meets its minimum. Returns [{emp, d, c}]
export function plugGaps(S, airport, monday, from = monday) {
  const T = { ...S, roster: { ...S.roster } }, out = [];
  for (const d of range(from, addDays(monday, 6))) for (const c of ['M', 'A', 'N']) {
    while (onShift(T, airport.id, d, c).length < airport.min[c]) {
      const spare = ['M', 'A', 'N'].filter(o => o !== c).flatMap(o => { const l = onShift(T, airport.id, d, o); return l.length > airport.min[o] ? l.filter(s => rested(T, s, d, c)) : []; });
      const pick = spare[0] || covers(T, airport.id, d, c, monday)[0];
      if (!pick) break;
      T.roster[`${pick.id}|${d}`] = { c }; out.push({ emp: pick.id, d, c });
    }
  }
  return out;
}

/* ---------- attendance ---------- */
export const STATUS = { on: 'On duty', done: 'Finished', due: 'Starts later', awaited: 'Not here yet', absent: 'Absent', leave: 'On leave', off: 'Day off', noout: 'No time out' };
export function status(S, s, d, now) {
  const a = S.attendance[`${s.id}|${d}`], h = shift(S, s, d), g = cfg(S);
  if (a?.in) {
    const late = Math.round((a.in.t - a.s) / MIN), r = { a, h, late: late > g.grace ? late : 0 };
    if (a.out) { const early = Math.round((a.e - a.out.t) / MIN); return { ...r, k: 'done', early: early > g.grace ? early : 0, mins: Math.round((a.out.t - a.in.t) / MIN) }; }
    return { ...r, k: now > a.e + 4 * HOUR ? 'noout' : 'on', mins: Math.round((Math.min(now, a.e) - a.in.t) / MIN) };
  }
  if (h.c === 'L') return { h, k: 'leave' };
  if (h.c === 'O') return { h, k: 'off' };
  if (now < h.start) return { h, a, k: 'due' };
  return { h, a, k: now < h.start + g.absentAfter * MIN ? 'awaited' : 'absent' };
}
// The attendance row someone is working on right now
export function working(S, s, now) {
  for (const d of [iso(now), addDays(iso(now), -1)]) { const a = S.attendance[`${s.id}|${d}`]; if (a?.in && !a.out && now < a.e + 4 * HOUR) return a; }
}
export const onDuty = (S, ap, now) => crew(S, ap).filter(s => working(S, s, now));
// Which day's shift matters now: last night's, if it is still running, else today's
export function dutyDay(S, s, now) {
  const w = working(S, s, now); if (w) return w.date;
  const y = addDays(iso(now), -1), h = shift(S, s, y);
  return works(h.c) && now < h.end && !S.attendance[`${s.id}|${y}`]?.out ? y : iso(now);
}
export const MUSTER = { P: 'Present', A: 'Absent', WO: 'Weekly off', CL: 'Casual leave', SL: 'Sick leave', EL: 'Earned leave', LWP: 'Leave without pay', '': 'Not yet' };
export function muster(S, s, d, now) {
  if (s.joined && d < s.joined) return '';
  const k = status(S, s, d, now), h = k.h;
  return k.k === 'off' ? (d <= iso(now) ? 'WO' : '') : k.k === 'leave' ? (h.kind || 'CL') : k.k === 'absent' ? 'A' : k.k === 'due' || k.k === 'awaited' ? '' : 'P';
}
export function monthTally(S, s, m, now) {
  const t = { P: 0, A: 0, WO: 0, CL: 0, SL: 0, EL: 0, LWP: 0, '': 0, late: 0, mins: 0 };
  for (const d of monthRange(m)) { t[muster(S, s, d, now)]++; const k = status(S, s, d, now); if (k.late) t.late++; if (k.k === 'done') t.mins += k.mins; }
  t.paid = t.P + t.WO + t.CL + t.SL + t.EL; t.lost = t.A + t.LWP; return t;
}
export function dayCounts(S, ap, d, now) {
  const t = { on: 0, done: 0, due: 0, awaited: 0, absent: 0, leave: 0, off: 0, noout: 0, late: 0, all: 0 };
  for (const s of crew(S, ap)) { const k = status(S, s, d, now); t[k.k]++; if (k.late) t.late++; t.all++; }
  return t;
}

/* ---------- leave ---------- */
export function leaveBalance(S, emp, year) {
  const used = { CL: 0, SL: 0, EL: 0, LWP: 0 }, wait = { CL: 0, SL: 0, EL: 0, LWP: 0 };
  for (const l of all(S, 'leaves')) if (l.emp === emp && l.from.slice(0, 4) === String(year)) { if (l.status === 'approved') used[l.kind] += l.days; if (l.status === 'waiting') wait[l.kind] += l.days; }
  return Object.entries(LEAVES).map(([k, v]) => ({ k, n: v.n, total: v.days, used: used[k], wait: wait[k], left: k === 'LWP' ? null : v.days - used[k] }));
}
// Weekly offs inside the leave are not counted
export const leaveDays = (S, s, from, to) => range(from, to).filter(d => shift(S, s, d).c !== 'O').length;
export function leaveImpact(S, l) {
  const s = S.staff[l.emp], a = S.airports[s.ap];
  return range(l.from, l.to).map(d => { const h = shift(S, s, d), c = works(h.c) ? slot(h) : null; if (!c) return null; const have = onShift(S, s.ap, d, c).length - 1; return have < a.min[c] ? { d, c, short: a.min[c] - have } : null; }).filter(Boolean);
}

/* ---------- salary ---------- */
const r = Math.round, up = n => Math.ceil(n - 1e-6);
export function salary(S, s, m, now, extra = {}) {
  const P = cfg(S).payroll, t = monthTally(S, s, m, now), days = monthDays(m), f = t.paid / days, pay = s.pay || { basic: 0, hra: 0, allow: 0 };
  const basic = r(pay.basic * f), hra = r(pay.hra * f), allow = r(pay.allow * f), other = +extra.other || 0, gross = basic + hra + allow + other, full = pay.basic + pay.hra + pay.allow;
  const ceiling = P.ceilings.find(([from]) => m >= from)[1], wage = Math.min(ceiling, Math.max(basic, r(gross / 2)));   // at least half of gross counts as wages under the labour codes
  const pf = r(wage * P.pf / 100), eps = r(wage * P.eps / 100), inEsi = full > 0 && full <= P.esiCeiling, pt = S.airports[s.ap]?.pt || { above: 0, amount: 0 };
  const esi = inEsi ? up(gross * P.esiEmp / 100) : 0, tax = pt.amount && gross > pt.above ? pt.amount : 0, cut = +extra.cut || 0, off = pf + esi + tax + cut;
  return { emp: s.id, ap: s.ap, m, days, paid: t.paid, present: t.P, absent: t.lost, basic, hra, allow, other, gross, wage, pf, esi, pt: tax, cut, off, net: gross - off,
    er: { pf: pf - eps, eps, esi: inEsi ? up(gross * P.esiEr / 100) : 0, edli: r(wage * P.edli / 100), admin: r(wage * P.admin / 100) } };
}
// EPFO's monthly return: one line per member, values joined by #~#
export const ecr = (S, slips) => slips.filter(p => S.staff[p.emp]?.uan).map(p => [S.staff[p.emp].uan, S.staff[p.emp].name.toUpperCase(), p.gross, p.wage, p.wage, p.wage, p.pf, p.er.eps, p.er.pf, p.absent, 0].join('#~#')).join('\r\n');

/* ---------- identity numbers ---------- */
const VD = '0123456789123406789523401789563401289567401239567859876043216598710432765982104387659321049876543210', VP = '01234567891576283094580379614289160435279453126870428657390127938064157046913258';
export const validAadhaar = n => { const d = String(n).replace(/\s/g, ''); if (!/^[2-9]\d{11}$/.test(d)) return false; let c = 0; [...d].reverse().forEach((x, i) => { c = +VD[c * 10 + +VP[(i % 8) * 10 + +x]]; }); return c === 0; };
export const validPan = n => /^[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]$/.test(n);
export const validIfsc = n => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(n);
export const validUan = n => /^\d{12}$/.test(n);
export const validEsi = n => /^\d{10}$/.test(n);
export const validPhone = n => /^(\+91)?\d{10}$/.test(String(n).replace(/[\s-]/g, ''));

/* ---------- documents and passes ---------- */
export const passOk = (s, d) => !s.pass || s.pass >= d;
export const dueState = (d, today) => !d ? 'none' : d < today ? 'ended' : daysBetween(today, d) <= 30 ? 'soon' : 'ok';
export const kycDone = s => Object.keys(KYC).every(k => s.kyc?.[k]?.s === 'verified');
// Every compliance item an airport should have, and whether it is in place
export function compliance(S, ap, today) {
  const out = [], docs = all(S, 'docs').filter(d => d.ap === ap && !d.emp), last = addMonths(monthOf(today), -1);
  for (const [k, t] of Object.entries(DOC_TYPES)) {
    if (t.every === 'month') { const d = docs.find(x => x.type === k && x.period === last); out.push({ n: `${t.n}, ${last}`, type: k, doc: d, st: d ? 'ok' : +today.slice(8) > 15 ? 'ended' : 'soon', why: d ? '' : 'Not uploaded' }); }
    else { const l = docs.filter(x => x.type === k); if (!l.length) out.push({ n: t.n, type: k, st: 'ended', why: 'Not uploaded' }); for (const d of l) out.push({ n: d.title, type: k, doc: d, st: dueState(d.expires, today) === 'none' ? 'ok' : dueState(d.expires, today), why: d.expires }); }
  }
  for (const s of crew(S, ap)) {
    out.push({ n: `${s.name}, entry pass`, emp: s.id, st: s.pass ? dueState(s.pass, today) : 'ended', why: s.pass || 'Not issued', group: 'people' });
    out.push({ n: `${s.name}, training`, emp: s.id, st: s.train ? dueState(s.train, today) : 'ended', why: s.train || 'Not done', group: 'people' });
    if (s.kyc) out.push({ n: `${s.name}, KYC`, emp: s.id, st: kycDone(s) ? 'ok' : 'ended', why: kycDone(s) ? '' : 'Not complete', group: 'people' });
  }
  const bad = out.filter(x => x.st === 'ended'); return { items: out, bad, soon: out.filter(x => x.st === 'soon'), score: out.length ? Math.floor(1000 * (out.length - bad.length) / out.length) / 10 : 100 };
}

/* ---------- passenger requests ---------- */
export const dueAt = (S, q) => q.t.new + (cfg(S).reach[q.type] || SERVICES[q.type].m) * MIN;
export const busy = (S, s) => all(S, 'requests').find(q => q.staff === s.id && (q.status === 'assigned' || q.status === 'helping'));
// Best helper first: on duty with a valid pass, free, trained, close by, speaks the language
export function rank(S, q, now) {
  return onDuty(S, q.ap, now).filter(s => passOk(s, iso(now))).map(s => {
    const b = busy(S, s), skill = s.skills.includes(SERVICES[q.type].skill), d = walk(s.zone || 'desk', q.zone), note = (q.note || '').toLowerCase();
    const lang = s.langs.find(l => l !== 'Hindi' && l !== 'English' && note.includes(l.toLowerCase()));
    return { s, b, skill, lang, d, score: (b ? 200 : 0) + (skill ? 0 : 40) - (lang ? 60 : 0) + d };
  }).sort((a, b) => a.score - b.score);
}

/* ---------- complaints and incidents ---------- */
export const hoursFor = (S, x) => x.sev ? cfg(S).escalation.incident[x.sev] : cfg(S).escalation.complaint;
export const caseDue = (S, x) => x.t + hoursFor(S, x)[Math.min(x.level || 0, 2)] * HOUR;
export const levelNow = (S, x, now) => Math.min(2, hoursFor(S, x).filter(h => now - x.t > h * HOUR).length);
export const isOpen = x => x.status !== 'closed';

/* ---------- VIP ---------- */
export const pastVisits = (S, vip, before = Infinity) => all(S, 'visits').filter(v => v.vip === vip && v.status === 'done' && v.t < before).sort((a, b) => b.t - a.t);

/* ---------- one day of service, summed up ---------- */
export function rollup(S, ap, d) {
  const rq = all(S, 'requests').filter(q => q.ap === ap && iso(q.t.new) === d && q.status !== 'cancelled'), met = rq.filter(q => q.t.helping), rated = rq.filter(q => q.rating), types = {};
  for (const q of rq) types[q.type] = (types[q.type] || 0) + 1;
  return { id: `${ap}|${d}`, ap, d, assists: rq.length, met: met.length, ontime: met.filter(q => q.t.helping <= dueAt(S, q)).length, rated: rated.length, stars: rated.reduce((a, q) => a + q.rating, 0), types, asked: S.tally[`${ap}|${d}`]?.n || [] };
}
export const dayOf = (S, ap, d, now) => d < iso(now) && S.daily[`${ap}|${d}`] || rollup(S, ap, d);

/* ---------- performance over a period ---------- */
export function measure(S, aps, from, to, now) {
  const m = { assists: 0, met: 0, ontimeN: 0, rated: 0, stars: 0, need: 0, filled: 0, rostered: 0, present: 0, absent: 0, late: 0, leave: 0, mins: 0, groomed: 0, groomOk: 0, closed: 0, inTime: 0, complaints: 0, praise: 0, vip: 0 };
  const today = iso(now), end = to > today ? today : to;
  for (const ap of aps) {
    const a = S.airports[ap], team = all(S, 'staff').filter(s => s.ap === ap && s.status !== 'joining');
    for (const d of range(from, end)) {
      const x = dayOf(S, ap, d, now); m.assists += x.assists; m.met += x.met; m.ontimeN += x.ontime; m.rated += x.rated; m.stars += x.stars;
      const here = { M: 0, A: 0, N: 0 };
      for (const s of team) {
        const k = status(S, s, d, now); if (k.k === 'off') continue; if (k.k === 'leave') { m.leave++; continue; } if (k.k === 'due' || k.k === 'awaited') continue;
        m.rostered++; if (k.k === 'absent') { m.absent++; continue; }
        m.present++; here[slot(k.h.c === 'O' || k.h.c === 'L' ? { c: k.a.c, s: '09:00' } : k.h)]++; if (k.late) m.late++; m.mins += k.mins || 0; if (k.a.groom) { m.groomed++; if (k.a.groom.status === 'approved') m.groomOk++; }
      }
      for (const c of ['M', 'A', 'N']) { if (at(d, SHIFTS[c].s) + 30 * MIN > now) continue; m.need += a.min[c]; m.filled += Math.min(a.min[c], here[c]); }
    }
  }
  const set = new Set(aps), lo = at(from), hi = at(addDays(end, 1));
  for (const c of all(S, 'cases')) if (set.has(c.ap) && c.t >= lo && c.t < hi) {
    if (c.kind === 'appreciation') m.praise++; if (c.kind !== 'complaint') continue;
    m.complaints++; if (c.closed || now - c.t > DAY) { m.closed++; if (c.closed && c.closed - c.t <= DAY) m.inTime++; }
  }
  for (const v of all(S, 'visits')) if (set.has(v.ap) && v.t >= lo && v.t < hi && v.status === 'done') m.vip++;
  return { ...m, ontime: pct(m.ontimeN, m.met), csat: m.rated ? m.stars / m.rated : null, coverage: pct(m.filled, m.need), attendance: pct(m.present, m.rostered), grooming: pct(m.groomOk, m.groomed), resolved: m.closed ? pct(m.inTime, m.closed) : null, perHour: m.mins ? m.assists / (m.mins / 60) : null };
}
export const GOALS = { ontime: ['Reached within target', '%', 'Share of requests where a helper arrived in time'], csat: ['Passenger rating', ' of 5', 'Average of all ratings'], coverage: ['Shifts fully staffed', '%', 'Against the contract minimum'], resolved: ['Complaints closed in 24 hours', '%', 'Share answered and closed within a day'], attendance: ['Attendance', '%', 'People present out of people rostered'], grooming: ['Grooming approved', '%', 'Photos passed by the supervisor'] };
