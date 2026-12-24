// Everything that can change a record. Each action names who may do it, checks it, then records what changed and writes the activity log.
import { MIN, HOUR, DAY, iso, at, addDays, addMonths, monday, range, monthOf, day, dayFull, monthName, clock, span, isDate } from './time.js';
import { SERVICES, ZONES, SHIFTS, GROOMING, LEAVES, DOC_TYPES, EMP_DOCS, KYC, KYC_STATUS, CASE_KINDS, SEVERITY, STAGES, QUERIES, ROLES, INCIDENTS } from './reference.js';
import * as R from './rules.js';
import { matchVip } from './names.js';

export class Refusal extends Error { constructor(message, field) { super(message); this.name = 'Refusal'; this.field = field; } }
const ALL = Object.keys(ROLES), SUP = ['supervisor', 'management'], HR = ['hr', 'management'], TOP = ['management'], SELF = ['staff', 'supervisor'];
const text = (v, max = 600) => String(v ?? '').trim().slice(0, max);
const code = n => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(rand() * 31)]).join('');
const rand = () => globalThis.crypto ? crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 : Math.random();

export const ACTIONS = {
  /* ---------- passenger help ---------- */
  'request.new': [['passenger', ...SUP], (x, p) => {
    const a = x.airport(p.ap), name = x.need(p.name, 'name', 'Enter a name so our helper can find you.', 80);
    if (!SERVICES[p.type]) x.no('Choose what you need.', 'type'); if (!ZONES[p.zone]) x.no('Choose where you are.', 'zone');
    const q = x.put('requests', { id: x.next('R'), key: code(12), ap: a.id, type: p.type, name, flight: text(p.flight, 10).toUpperCase(), zone: p.zone, note: text(p.note, 300), party: Math.min(9, Math.max(1, +p.party || 1)), pin: String(1000 + Math.floor(rand() * 9000)), status: 'new', t: { new: x.now } });
    x.log(`Asked for ${SERVICES[q.type].n.toLowerCase()} at ${ZONES[q.zone].n}`, q.id, a.id, x.u.role === 'passenger' ? name : null);
    x.tell({ role: 'supervisor', ap: a.id }, `${SERVICES[q.type].n} needed at ${ZONES[q.zone].n}`, 'requests', q.type === 'med' ? 'bad' : ''); return { id: q.id, key: q.key };
  }],
  'request.assign': [SUP, (x, p) => {
    const q = x.edit('requests', p.id), s = x.staff(p.emp); x.same(q.ap, s.ap);
    if (!['new', 'assigned'].includes(q.status)) x.no('That request has already moved on.'); if (R.busy(x.S, s)) x.no(`${s.name} is with another passenger.`);
    if (!R.working(x.S, s, x.now)) x.no(`${s.name} is not on duty.`); if (!R.passOk(s, x.today)) x.no(`${s.name}’s entry pass has ended.`);
    q.staff = s.id; q.status = 'assigned'; q.t.assigned = x.now; x.log(`Assigned ${s.name}`, q.id, q.ap); x.tell({ emp: s.id, ap: q.ap }, `Go to ${ZONES[q.zone].n}: ${SERVICES[q.type].n.toLowerCase()} for ${q.name}`, 'today', 'bad'); return { name: s.name };
  }],
  'request.take': [['staff'], (x, p) => {
    const q = x.edit('requests', p.id), s = x.self(); x.same(q.ap, s.ap);
    if (q.status !== 'new') x.no('Someone else has just taken this one.'); if (R.busy(x.S, s)) x.no('Finish your current request first.'); if (!R.working(x.S, s, x.now)) x.no('Time in before you take a request.');
    q.staff = s.id; q.status = 'assigned'; q.t.assigned = x.now; x.log('Took the request', q.id, q.ap);
  }],
  'request.reach': [['staff'], (x, p) => {
    const q = x.edit('requests', p.id); if (q.staff !== x.u.emp || q.status !== 'assigned') x.no('This request is no longer yours.');
    if (text(p.pin) !== q.pin) x.no('That PIN does not match. Ask the passenger to read it again.', 'pin');
    q.status = 'helping'; q.t.helping = x.now; x.edit('staff', x.u.emp).zone = q.zone; x.log('Reached the passenger, PIN matched', q.id, q.ap);
  }],
  'request.finish': [['staff', ...SUP], (x, p) => {
    const q = x.edit('requests', p.id); if (x.u.role === 'staff' && q.staff !== x.u.emp) x.no('This request is not yours.'); if (q.status !== 'helping') x.no('Reach the passenger first.');
    q.status = 'done'; q.t.done = x.now; x.log('Finished the request', q.id, q.ap);
  }],
  'request.cancel': [['passenger', ...SUP], (x, p) => { const q = x.edit('requests', p.id); x.keyed(q); if (!['new', 'assigned'].includes(q.status)) x.no('Your helper is already with you.'); q.status = 'cancelled'; q.t.cancelled = x.now; x.log('Cancelled the request', q.id, q.ap, x.u.role === 'passenger' ? q.name : null); if (q.staff) x.tell({ emp: q.staff, ap: q.ap }, `${q.name} cancelled. You are free again.`, 'today'); }],
  'request.rate': [['passenger'], (x, p) => {
    const q = x.edit('requests', p.id); x.keyed(q); const n = +p.stars; if (!(n >= 1 && n <= 5)) x.no('Choose 1 to 5 stars.'); if (q.status !== 'done') x.no('You can rate this once it is finished.');
    q.rating = n; x.log(`Rated the service ${n} of 5`, q.id, q.ap, q.name); const c = text(p.note);
    if (n <= 2 || c) x.open(n <= 2 ? 'complaint' : n >= 4 ? 'appreciation' : 'suggestion', { ap: q.ap, name: q.name, text: c || `Rated ${n} of 5 with no comment.`, topic: 'Other', req: q.id, emp: q.staff, key: q.key });
  }],
  'query.tap': [['staff', ...SUP], (x, p) => { const ap = x.u.ap || p.ap, id = `${ap}|${x.today}`, t = x.S.tally[id] ? x.edit('tally', id) : x.put('tally', { id, ap, d: x.today, n: QUERIES.map(() => 0) }), i = +p.i; if (!(i in QUERIES)) x.no('Unknown question.'); t.n[i] = Math.max(0, t.n[i] + (p.n < 0 ? -1 : 1)); }],
  'alert.call': [['staff'], (x) => { const s = x.self(); x.log(`Called the control room from ${ZONES[s.zone || 'desk'].n}`, s.id, s.ap); x.tell({ role: 'supervisor', ap: s.ap }, `${s.name} needs you at ${ZONES[s.zone || 'desk'].n}`, 'live', 'bad'); }],

  /* ---------- time in and time out ---------- */
  'attendance.in': [SELF, (x, p) => {
    const s = x.self(), a = x.airport(s.ap), d = R.dutyDay(x.S, s, x.now), h = R.shift(x.S, s, d), id = `${s.id}|${d}`, old = x.S.attendance[id];
    if (!R.works(h.c)) x.no('You have no shift today. Ask your supervisor to add you to the roster.'); if (old?.in) x.no('You have already timed in for this shift.');
    if (x.now < h.start - 90 * MIN) x.no(`You can time in from ${clock(h.start - 90 * MIN)}.`); if (x.now > h.end) x.no('This shift has ended. Ask your supervisor to correct your attendance.');
    if (!R.passOk(s, x.today)) x.no('Your entry pass has ended. Speak to your supervisor before you start.');
    const pos = x.place(a, p), face = x.photo(p.selfie, 'selfie', 'Take your selfie first.'), full = x.photo(p.groom, 'grooming', 'Take your full uniform photo first.');
    x.put('attendance', { id, emp: s.id, ap: s.ap, date: d, c: h.c, s: h.start, e: h.end, in: { t: x.now, ...pos, photo: face }, groom: { photo: full, checks: GROOMING.map((_, i) => !!p.checks?.[i]), status: 'waiting', t: x.now } });
    x.edit('staff', s.id).zone = 'desk'; const late = Math.round((x.now - h.start) / MIN); x.log(`Timed in, ${pos.dist} m from the airport point${late > R.cfg(x.S).grace ? `, ${late} min late` : ''}`, s.id, s.ap);
    x.tell({ role: 'supervisor', ap: s.ap }, `${s.name} timed in. Uniform photo to check.`, 'grooming'); return { late: late > R.cfg(x.S).grace ? late : 0 };
  }],
  'attendance.out': [SELF, (x, p) => {
    const s = x.self(), w = R.working(x.S, s, x.now); if (!w) x.no('You are not timed in.'); if (R.busy(x.S, s)) x.no('Finish your current request before you time out.');
    const a = x.edit('attendance', w.id), pos = x.place(x.airport(s.ap), p); a.out = { t: x.now, ...pos, photo: x.photo(p.selfie, 'selfie', 'Take your selfie first.') }; x.log(`Timed out after ${span(x.now - a.in.t)}`, s.id, s.ap);
  }],
  'attendance.mark': [SUP, (x, p) => {
    const s = x.staff(p.emp), id = `${s.id}|${p.date}`, h = R.shift(x.S, s, p.date), why = x.need(p.why, 'why', 'Write why you are changing this record.', 200), sh = x.S.sheets[`${s.ap}|${p.date}`];
    if (!isDate(p.date) || p.date > x.today) x.no('Choose a day up to today.', 'date'); if (sh?.status === 'approved') x.no('The client has approved this day. It can no longer be changed.');
    if (!R.works(h.c)) x.no(`${s.name} has no shift on ${day(p.date)}. Change the roster first.`);
    const old = x.S.attendance[id], tm = (v, f) => { if (!v) return null; if (!/^\d\d:\d\d$/.test(v)) x.no('Use a time like 06:10.', f); let t = at(p.date, v); if (t < h.start - 6 * HOUR) t += DAY; return t; }, i = tm(p.in, 'in'), o = tm(p.out, 'out');
    if (i > x.now || o > x.now) x.no('That time has not happened yet.', i > x.now ? 'in' : 'out'); if (o && !i) x.no('Enter a time in as well.', 'in'); if (o && o <= i) x.no('Time out must be after time in.', 'out');
    const row = { id, emp: s.id, ap: s.ap, date: p.date, c: h.c, s: h.start, e: h.end, groom: old?.groom, fix: { by: x.u.name, why, t: x.now } };
    if (i) row.in = old?.in && Math.abs(old.in.t - i) < MIN ? old.in : { t: i, mode: 'manual', photo: old?.in?.photo }; else row.absent = true; if (o) row.out = old?.out && Math.abs(old.out.t - o) < MIN ? old.out : { t: o, mode: 'manual', photo: old?.out?.photo };
    x.put('attendance', row); x.log(`Corrected ${s.name}’s attendance for ${day(p.date)}: ${why}`, s.id, s.ap); x.tell({ emp: s.id, ap: s.ap }, `Your attendance for ${day(p.date)} was corrected`, 'today');
  }],
  'groom.redo': [SELF, (x, p) => { const s = x.self(), w = R.working(x.S, s, x.now); if (!w) x.no('You are not timed in.'); const a = x.edit('attendance', w.id); a.groom = { ...a.groom, photo: x.photo(p.groom, 'grooming', 'Take your full uniform photo first.'), checks: GROOMING.map((_, i) => !!p.checks?.[i]), status: 'waiting', t: x.now, tries: (a.groom?.tries || 1) + 1 }; x.log('Sent a new uniform photo', s.id, s.ap); x.tell({ role: 'supervisor', ap: s.ap }, `${s.name} sent a new uniform photo`, 'grooming'); }],
  'groom.decide': [SUP, (x, p) => {
    const a = x.edit('attendance', p.id), s = x.staff(a.emp); if (!a.groom) x.no('There is no uniform photo for this shift.'); if (!p.ok) x.need(p.note, 'note', 'Say what needs fixing.');
    Object.assign(a.groom, { status: p.ok ? 'approved' : 'rejected', by: x.u.name, done: x.now, note: p.ok ? '' : text(p.note, 200) }); x.log(p.ok ? `Approved ${s.name}’s uniform` : `Sent ${s.name}’s uniform back: ${a.groom.note}`, s.id, s.ap);
    x.tell({ emp: s.id, ap: s.ap }, p.ok ? 'Your uniform photo is approved' : `Fix your uniform: ${a.groom.note}`, 'today', p.ok ? '' : 'bad');
  }],

  /* ---------- client approval ---------- */
  'sheet.send': [SUP, (x, p) => {
    const a = x.airport(p.ap), id = `${a.id}|${p.date}`, old = x.S.sheets[id]; if (!isDate(p.date) || p.date > x.today) x.no('Choose a day up to today.'); if (old?.status === 'approved') x.no('The client has already approved this day.');
    const crew = R.crew(x.S, a.id), open = crew.filter(s => ['due', 'awaited', 'on'].includes(R.status(x.S, s, p.date, x.now).k)); if (open.length) x.no(`${open.length} ${open.length === 1 ? 'person is' : 'people are'} still on shift or yet to start. Send this after the last shift ends.`);
    x.put('sheets', { id, ap: a.id, date: p.date, status: 'sent', sent: x.now, by: x.u.name, back: {}, note: text(p.note, 300), round: (old?.round || 0) + 1 }); x.log(`Sent attendance for ${day(p.date)} to the client`, p.date, a.id); x.tell({ role: 'client', ap: a.id }, `Attendance for ${day(p.date)} is ready to approve`, 'attendance');
  }],
  'sheet.decide': [['client'], (x, p) => {
    const sh = x.edit('sheets', `${x.u.ap}|${p.date}`), back = Object.fromEntries(Object.entries(p.back || {}).map(([k, v]) => [k, text(v, 200)])); if (sh.status !== 'sent') x.no('This day is not waiting for approval.');
    for (const k in back) if (!back[k]) x.no('Give a reason for each person you send back.', `back-${k}`);
    const n = Object.keys(back).length; Object.assign(sh, { status: n ? 'returned' : 'approved', back, decided: x.now, who: x.u.name }); x.log(n ? `Sent back ${n} attendance ${n === 1 ? 'record' : 'records'} for ${day(p.date)}` : `Approved attendance for ${day(p.date)}`, p.date, sh.ap);
    x.tell({ role: 'supervisor', ap: sh.ap }, n ? `Client sent back ${n} attendance ${n === 1 ? 'record' : 'records'} for ${day(p.date)}` : `Client approved attendance for ${day(p.date)}`, 'attendance', n ? 'bad' : '');
  }],

  /* ---------- roster and leave ---------- */
  'roster.set': [SUP, (x, p) => {
    const s = x.staff(p.emp); if (!SHIFTS[p.c]) x.no('Choose a shift.'); if (!isDate(p.date) || p.date < x.today) x.no('You can change today and later days only.');
    if (x.S.attendance[`${s.id}|${p.date}`]?.in) x.no(`${s.name} has already timed in for this day.`); const was = R.shift(x.S, s, p.date), o = { id: `${s.id}|${p.date}`, emp: s.id, ap: s.ap, date: p.date, c: p.c, why: text(p.why, 200) };
    if (p.c === 'G') { if (!/^\d\d:\d\d$/.test(p.s) || !/^\d\d:\d\d$/.test(p.e)) x.no('Enter the start and end time.', 's'); o.s = p.s; o.e = p.e; } x.put('roster', o);
    x.log(`Changed ${s.name} on ${day(p.date)} from ${was.n.toLowerCase()} to ${SHIFTS[p.c].n.toLowerCase()}`, s.id, s.ap); x.tell({ emp: s.id, ap: s.ap }, `Your shift on ${day(p.date)} is now ${SHIFTS[p.c].n.toLowerCase()}`, 'roster', p.date === x.today ? 'bad' : '');
  }],
  'roster.fill': [SUP, (x, p) => {
    const a = x.airport(p.ap), from = p.monday > x.today ? p.monday : x.today, plan = R.plugGaps(x.S, a, p.monday, from);
    for (const c of plan) { const s = x.staff(c.emp); x.put('roster', { id: `${s.id}|${c.d}`, emp: s.id, ap: s.ap, date: c.d, c: c.c, why: 'Filled a gap' }); x.log(`Moved ${s.name} to ${SHIFTS[c.c].n.toLowerCase()} on ${day(c.d)}`, s.id, s.ap); x.tell({ emp: s.id, ap: s.ap }, `Your shift on ${day(c.d)} is now ${SHIFTS[c.c].n.toLowerCase()}`, 'roster'); }
    return { plan, left: R.gaps(x.S, a, from, addDays(p.monday, 6)).length };
  }],
  'roster.cover': [SUP, (x, p) => {
    const s = x.staff(p.emp), g = x.staff(p.away); x.same(s.ap, g.ap); const h = R.shift(x.S, g, p.date); if (!R.works(h.c)) x.no(`${g.name} has no shift that day.`); if (R.shift(x.S, s, p.date).c !== 'O') x.no(`${s.name} is already on the roster that day.`);
    x.put('roster', { id: `${s.id}|${p.date}`, emp: s.id, ap: s.ap, date: p.date, c: 'G', s: h.s, e: h.e, why: `Covering ${g.name}` }); x.log(`Called ${s.name} to cover ${g.name} on ${day(p.date)}`, s.id, s.ap); x.tell({ emp: s.id, ap: s.ap }, `Please cover ${h.s} to ${h.e} on ${day(p.date)}`, 'roster', 'bad'); return { name: s.name };
  }],
  'leave.apply': [SELF, (x, p) => {
    const s = x.self(); if (!LEAVES[p.kind]) x.no('Choose the kind of leave.', 'kind'); if (!isDate(p.from) || p.from < x.today) x.no('Choose a first day from today onward.', 'from'); if (!isDate(p.to) || p.to < p.from) x.no('The last day must be on or after the first day.', 'to');
    if (R.all(x.S, 'leaves').some(l => l.emp === s.id && ['waiting', 'approved'].includes(l.status) && l.from <= p.to && l.to >= p.from)) x.no('You already have leave in these dates.', 'from');
    const days = R.leaveDays(x.S, s, p.from, p.to), b = R.leaveBalance(x.S, s.id, p.from.slice(0, 4)).find(b => b.k === p.kind); if (!days) x.no('Those days are already your days off.', 'from'); if (b.left != null && days > b.left - b.wait) x.no(`You have ${Math.max(0, b.left - b.wait)} ${b.n.toLowerCase()} days left. Choose fewer days or another kind.`, 'kind');
    const l = x.put('leaves', { id: x.next('LV'), emp: s.id, ap: s.ap, kind: p.kind, from: p.from, to: p.to, days, why: x.need(p.why, 'why', 'Write a short reason.', 300), status: 'waiting', t: x.now });
    x.log(`Asked for ${days} ${days === 1 ? 'day' : 'days'} ${LEAVES[p.kind].n.toLowerCase()} from ${day(p.from)}`, l.id, s.ap); x.tell({ role: 'supervisor', ap: s.ap }, `${s.name} asked for leave from ${day(p.from)}`, 'leave'); return { id: l.id, days };
  }],
  'leave.cancel': [SELF, (x, p) => { const l = x.edit('leaves', p.id); if (l.emp !== x.u.emp || l.status !== 'waiting') x.no('Only leave that is still waiting can be cancelled.'); l.status = 'cancelled'; x.log('Cancelled a leave request', l.id, l.ap); }],
  'leave.decide': [[...SUP, 'hr'], (x, p) => {
    const l = x.edit('leaves', p.id), s = x.staff(l.emp); if (l.status !== 'waiting') x.no('This request has already been decided.'); if (l.emp === x.u.emp) x.no('Someone else has to decide your own leave.'); if (!p.ok) x.need(p.note, 'note', 'Give a reason so they can plan again.');
    const on = p.ok ? range(l.from, l.to).filter(d => R.shift(x.S, s, d).c !== 'O') : []; Object.assign(l, { status: p.ok ? 'approved' : 'refused', by: x.u.name, done: x.now, note: text(p.note, 200) });
    for (const d of on) x.put('roster', { id: `${s.id}|${d}`, emp: s.id, ap: s.ap, date: d, c: 'L', kind: l.kind });
    x.log(`${p.ok ? 'Approved' : 'Refused'} ${s.name}’s leave from ${day(l.from)}`, l.id, s.ap); x.tell({ emp: s.id, ap: s.ap }, p.ok ? `Leave approved from ${day(l.from)} to ${day(l.to)}` : `Leave from ${day(l.from)} was not approved: ${l.note}`, 'leave', p.ok ? '' : 'bad');
  }],

  /* ---------- VIP ---------- */
  'visit.import': [SUP, (x, p) => {
    const a = x.airport(p.ap), rows = (p.rows || []).slice(0, 200); if (!rows.length) x.no('There is nothing to add.'); let repeat = 0;
    for (const r of rows) if (x.visit(a, r)) repeat++; x.log(`Added ${rows.length} VIP ${rows.length === 1 ? 'movement' : 'movements'}`, p.rows[0].date, a.id); x.tell({ role: 'supervisor', ap: a.id }, `${rows.length} VIP ${rows.length === 1 ? 'movement' : 'movements'} added${repeat ? `, ${repeat} we have looked after before` : ''}`, 'vip'); return { n: rows.length, repeat };
  }],
  'visit.assign': [SUP, (x, p) => { const v = x.edit('visits', p.id), s = x.staff(p.emp); x.same(v.ap, s.ap); if (v.status === 'done') x.no('This visit is finished.'); v.staff = s.id; x.log(`Assigned ${s.name} to a VIP`, v.id, v.ap); x.tell({ emp: s.id, ap: s.ap }, `You are looking after ${x.S.vips[v.vip].name} at ${clock(v.t)}`, 'today'); }],
  'visit.step': [['staff', ...SUP], (x, p) => {
    const v = x.edit('visits', p.id), n = x.S.vips[v.vip].name; if (x.u.role === 'staff' && v.staff !== x.u.emp) x.no('This guest is not assigned to you.'); if (!{ expected: ['arrived', 'missed'], arrived: ['done'] }[v.status]?.includes(p.to)) x.no('That step is not possible now.');
    v.status = p.to; v[p.to] = x.now; if (p.to === 'done') { v.stars = +p.stars || null; v.note = text(p.note, 300); if (v.note && p.keep) { const g = x.edit('vips', v.vip); g.special = [g.special, v.note].filter(Boolean).join('. ').slice(0, 400); } }
    x.log({ arrived: 'VIP arrived', done: 'Finished looking after a VIP', missed: 'VIP did not travel' }[p.to], v.id, v.ap); if (p.to === 'arrived') { const past = R.pastVisits(x.S, v.vip, v.t).length; x.tell({ role: 'supervisor', ap: v.ap }, `${n} has arrived${past ? `, visit number ${past + 1}` : ''}`, `vip-${v.id}`, 'vip'); if (v.staff) x.tell({ emp: v.staff, ap: v.ap }, `${n} has arrived`, `vip-${v.id}`, 'vip'); }
  }],
  'vip.save': [SUP, (x, p) => { const g = p.id ? x.edit('vips', p.id) : x.put('vips', { id: x.next('G'), since: x.now }); Object.assign(g, { name: x.need(p.name, 'name', 'Enter the guest’s name.', 80), post: text(p.post, 80), org: text(p.org, 80), food: text(p.food, 160), drink: text(p.drink, 160), special: text(p.special, 400) }); x.log(p.id ? 'Updated a VIP profile' : 'Added a VIP profile', g.id, x.u.ap); return { id: g.id }; }],

  /* ---------- feedback and complaints ---------- */
  'case.new': [['passenger', 'client', ...SUP], (x, p) => {
    const a = x.airport(p.ap); if (!CASE_KINDS[p.kind]) x.no('Choose the kind of message.', 'kind'); const name = x.need(p.name || (x.u.role === 'client' ? x.u.name : ''), 'name', 'Enter your name so we can reply.', 80), t = x.need(p.text, 'text', 'Write a few words first.');
    const c = x.open(p.kind, { ap: a.id, name, contact: text(p.contact, 80), text: t, topic: text(p.topic, 40) || 'Other', emp: x.S.staff[p.emp]?.ap === a.id ? p.emp : null, by: x.u.role === 'client' ? x.u.id : null, from: x.u.role }); return { id: c.id, key: c.key };
  }],
  'case.close': [SUP, (x, p) => { const c = x.edit('cases', p.id); if (c.status === 'closed') x.no('This is already closed.'); c.msgs.push({ who: x.u.name, t: x.now, text: x.need(p.text, 'text', 'Write what was done.') }); c.status = 'closed'; c.closed = x.now; x.log(`Replied and closed ${CASE_KINDS[c.kind].toLowerCase()} from ${c.name}`, c.id, c.ap); if (c.by) x.tell({ role: 'client', ap: c.ap }, `${c.id} is answered`, 'feedback'); }],
  'case.note': [SUP, (x, p) => { const c = x.edit('cases', p.id); (c.notes ||= []).push({ who: x.u.name, t: x.now, text: x.need(p.text, 'text', 'Write a note first.') }); if (c.status === 'open') c.status = 'working'; x.log('Added a note', c.id, c.ap); }],
  'case.up': [SUP, (x, p) => { const c = x.edit('cases', p.id); if (c.status === 'closed') x.no('This is already closed.'); x.raise(c, 'Moved up by ' + x.u.name); }],
  'case.reopen': [['passenger', 'client'], (x, p) => { const c = x.edit('cases', p.id); x.keyed(c); if (c.status !== 'closed') x.no('This is still open.'); c.status = 'open'; c.t0 ||= c.t; c.t = x.now; c.level = Math.min(2, (c.level || 0) + 1); delete c.closed; c.msgs.push({ who: c.name, t: x.now, text: x.need(p.text, 'text', 'Tell us what is still wrong.'), them: 1 }); x.log('Reopened the complaint', c.id, c.ap, c.name); x.tell({ role: 'supervisor', ap: c.ap }, `${c.name} reopened ${c.id}`, 'feedback', 'bad'); }],

  /* ---------- incidents ---------- */
  'incident.new': [['staff', ...SUP], (x, p) => {
    const ap = x.airport(p.ap || x.u.ap).id; if (!INCIDENTS.includes(p.type)) x.no('Choose what kind of incident it was.', 'type'); if (!SEVERITY[p.sev]) x.no('Choose how serious it was.', 'sev'); if (!ZONES[p.zone]) x.no('Choose where it happened.', 'zone'); const what = x.need(p.what, 'what', 'Describe what happened.', 1200);
    const n = x.put('incidents', { id: x.next('I'), ap, type: p.type, sev: p.sev, zone: p.zone, title: `${p.type} at ${ZONES[p.zone].n}`, what, people: text(p.people, 200), photo: p.photo ? x.photo(p.photo, 'incident', '') : null, summary: '', t: x.now, by: x.u.emp || x.u.id, who: x.u.name, status: 'reported', level: 0, actions: [], steps: [{ s: 'reported', t: x.now, who: x.u.name }] });
    x.log(`Reported an incident: ${n.title}`, n.id, ap); x.tell({ role: 'supervisor', ap }, `${SEVERITY[p.sev]} incident: ${n.title}`, `incident-${n.id}`, 'bad'); if (['high', 'critical'].includes(p.sev)) { x.tell({ role: 'management' }, `${SEVERITY[p.sev]} incident at ${x.S.airports[ap].name}: ${p.type}`, `incident-${n.id}`, 'bad'); x.tell({ role: 'client', ap }, `${SEVERITY[p.sev]} incident reported: ${n.title}`, `incident-${n.id}`, 'bad'); } return { id: n.id };
  }],
  'incident.study': [SUP, (x, p) => { const n = x.edit('incidents', p.id); x.unclosed(n); n.cause = x.need(p.cause, 'cause', 'Write the cause you found.', 800); n.summary = x.need(p.summary, 'summary', 'Write one or two lines the client can read.', 400); n.authority = text(p.authority, 60) || 'Not needed'; n.fileBy = n.authority !== 'Not needed' && isDate(p.fileBy) ? p.fileBy : null; if (n.authority !== 'Not needed' && !n.fileBy) x.no('Enter the date this report is due.', 'fileBy'); if (n.status === 'reported') x.step(n, 'investigating'); x.log('Recorded the investigation', n.id, n.ap); }],
  'incident.filed': [SUP, (x, p) => { const n = x.edit('incidents', p.id); n.filed = { ref: x.need(p.ref, 'ref', 'Enter the reference number.', 60), t: x.now, who: x.u.name }; x.log(`Filed ${n.authority}, reference ${n.filed.ref}`, n.id, n.ap); }],
  'incident.act': [SUP, (x, p) => { const n = x.edit('incidents', p.id); x.unclosed(n); if (!n.cause) x.no('Record the investigation before you add actions.'); if (!['corrective', 'preventive'].includes(p.kind)) x.no('Choose the kind of action.', 'kind'); if (!isDate(p.due) || p.due < x.today) x.no('Choose a due date from today onward.', 'due'); n.actions.push({ id: code(6), kind: p.kind, text: x.need(p.text, 'text', 'Write what will be done.', 300), owner: x.need(p.owner, 'owner', 'Name who will do it.', 80), due: p.due }); if (['reported', 'investigating'].includes(n.status)) x.step(n, 'actions'); if (n.status === 'verify') x.step(n, 'actions'); x.log(`Added a ${p.kind} action`, n.id, n.ap); }],
  'incident.did': [SUP, (x, p) => { const n = x.edit('incidents', p.id), a = n.actions.find(a => a.id === p.act); if (!a || a.done) x.no('That action is already complete.'); a.done = x.now; a.by = x.u.name; x.log(`Completed action: ${a.text}`, n.id, n.ap); if (n.actions.every(a => a.done)) x.step(n, 'verify'); }],
  'incident.close': [SUP, (x, p) => { const n = x.edit('incidents', p.id); x.unclosed(n); if (n.status !== 'verify') x.no('Complete every action first.'); if (n.authority && n.authority !== 'Not needed' && !n.filed) x.no(`Enter the reference for the ${n.authority} first.`); n.proof = x.need(p.proof, 'proof', 'Write how you checked that the fix works.', 400); n.closed = x.now; x.step(n, 'closed'); x.log('Checked the fix and closed the incident', n.id, n.ap); x.tell({ role: 'client', ap: n.ap }, `Incident closed: ${n.title}`, `incident-${n.id}`); }],
  'incident.up': [SUP, (x, p) => { const n = x.edit('incidents', p.id); x.unclosed(n); x.raise(n, 'Moved up by ' + x.u.name); }],

  /* ---------- lost items ---------- */
  'lost.new': [['passenger', 'staff', ...SUP], (x, p) => { const a = x.airport(p.ap || x.u.ap), side = x.u.role === 'passenger' ? 'lost' : p.side === 'lost' ? 'lost' : 'found', it = x.need(p.item, 'item', 'Describe the item, such as its colour or brand.', 160), by = x.u.role === 'passenger' ? x.need(p.name, 'name', 'Enter your name so we can reach you.', 80) : x.u.name; const l = x.put('lost', { id: x.next('L'), key: code(12), ap: a.id, side, item: it, cat: text(p.cat, 20) || 'Other', zone: ZONES[p.zone] ? p.zone : 'desk', by, contact: text(p.contact, 80), t: x.now, status: side === 'lost' ? 'searching' : 'held' }); x.log(`${side === 'lost' ? 'Reported lost' : 'Handed in'}: ${it}`, l.id, a.id, by); return { id: l.id, key: l.key }; }],
  'lost.return': [SUP, (x, p) => { const l = x.edit('lost', p.id), n = x.need(p.name, 'name', 'Enter the name shown on the ID.', 80); if (l.status === 'returned') x.no('This item is already returned.'); l.status = 'returned'; l.to = n; l.done = x.now; x.log(`Returned “${l.item}” to ${n}`, l.id, l.ap); }],

  /* ---------- statutory documents ---------- */
  'doc.add': [HR, (x, p) => {
    const a = x.airport(p.ap), t = DOC_TYPES[p.type]; if (!t) x.no('Choose the kind of document.', 'type'); const f = x.S.files[p.file]; if (!f && !p.made) x.no('Choose the file to upload.', 'file'); if (t.every === 'month' && !/^\d{4}-\d{2}$/.test(p.period || '')) x.no('Choose the month it covers.', 'period'); if (t.every === 'expiry' && !isDate(p.expires)) x.no('Enter the date it is valid until.', 'expires');
    const old = t.every === 'month' ? R.all(x.S, 'docs').find(d => d.ap === a.id && d.type === p.type && d.period === p.period) : p.replace && x.S.docs[p.replace], d = old ? x.edit('docs', old.id) : { id: x.next('D'), versions: [] };
    if (old) d.versions.push({ file: d.file, name: d.name, t: d.t, by: d.by }); Object.assign(d, { ap: a.id, type: p.type, title: text(p.title, 100) || (t.every === 'month' ? `${t.n}, ${monthName(p.period)}` : t.n), period: p.period || null, expires: p.expires || null, file: p.file || null, made: p.made || null, name: f?.name || text(p.name, 80), size: f?.size || 0, access: ['none', 'view', 'download'].includes(p.access) ? p.access : 'download', by: x.u.name, t: x.now }); x.put('docs', d);
    x.log(old ? `Replaced ${d.title}` : `Uploaded ${d.title}`, d.id, a.id); if (d.access !== 'none') x.tell({ role: 'client', ap: a.id }, `${d.title} is available`, 'documents'); return { id: d.id };
  }],
  'doc.access': [HR, (x, p) => { const d = x.edit('docs', p.id); if (!['none', 'view', 'download'].includes(p.access)) x.no('Choose what the client can do.'); d.access = p.access; x.log(`Set ${d.title} to ${{ none: 'hidden from the client', view: 'view only', download: 'view and download' }[p.access]}`, d.id, d.ap); }],
  'doc.open': [ALL, (x, p) => { const d = x.S.docs[p.id]; if (!d || !x.sees('docs', d)) x.no('You cannot open this document.'); if (p.save && x.u.role === 'client' && d.access !== 'download') x.no('This document is view only.'); x.log(`${p.save ? 'Downloaded' : 'Viewed'} ${d.title}`, d.id, d.ap); }],
  'doc.mine': [['staff', 'supervisor', ...HR], (x, p) => { const s = HR.includes(x.u.role) ? x.staff(p.emp) : x.self(), n = EMP_DOCS[p.type], f = x.S.files[p.file]; if (!n) x.no('Choose the kind of document.', 'type'); if (!f) x.no('Choose the file to upload.', 'file'); const d = x.put('docs', { id: x.next('D'), emp: s.id, ap: s.ap, type: p.type, title: n, file: f.id, name: f.name, size: f.size, by: x.u.name, t: x.now, versions: [] }), e = x.edit('staff', s.id); if (KYC[p.type]) { e.kyc = { ...e.kyc, [p.type]: { ...e.kyc?.[p.type], s: 'received', t: x.now, by: x.u.name } }; } x.log(`Uploaded ${n.toLowerCase()} for ${s.name}`, s.id, s.ap, null, 'staff'); if (!HR.includes(x.u.role)) x.tell({ role: 'hr' }, `${s.name} uploaded ${n.toLowerCase()}`, `person-${s.id}`); return { id: d.id }; }],

  /* ---------- people ---------- */
  'staff.new': [HR, (x, p) => {
    const a = x.airport(p.ap), name = x.need(p.name, 'name', 'Enter the full name as on Aadhaar.', 80), clean = v => text(v).replace(/\s/g, '').toUpperCase(); if (!R.validPhone(p.phone)) x.no('Enter a 10-digit mobile number.', 'phone'); if (!isDate(p.dob) || p.dob > addDays(x.today, -18 * 365.25 | 0)) x.no('Enter a date of birth. The person must be 18 or older.', 'dob'); if (!isDate(p.joined)) x.no('Enter the joining date.', 'joined');
    const pan = clean(p.pan), ad = clean(p.aadhaar), ifsc = clean(p.ifsc), acc = clean(p.account), uan = clean(p.uan); if (ad && !R.validAadhaar(ad)) x.no('That Aadhaar number has a mistake. Check all 12 digits.', 'aadhaar'); if (pan && !R.validPan(pan)) x.no('A PAN looks like ABCPK1234F.', 'pan'); if (ifsc && !R.validIfsc(ifsc)) x.no('An IFSC looks like SBIN0001234.', 'ifsc'); if (acc && !/^\d{8,18}$/.test(acc)) x.no('Enter the account number, digits only.', 'account'); if (uan && !R.validUan(uan)) x.no('A UAN has 12 digits.', 'uan'); if (!p.agree) x.no('Tick the box once the person has agreed.', 'agree');
    const s = x.put('staff', { id: x.next('E'), ap: a.id, name, job: text(p.job, 40) || 'MIHY associate', phone: text(p.phone, 16), email: text(p.email, 80), dob: p.dob, gender: text(p.gender, 12), address: text(p.address, 200), nominee: text(p.nominee, 80), joined: p.joined, langs: p.langs?.length ? p.langs.slice(0, 8) : ['Hindi', 'English'], skills: p.skills || [], shift: null, off: null, zone: 'desk', status: 'joining', pay: { basic: +p.basic || 0, hra: +p.hra || 0, allow: +p.allow || 0 }, pan, aadhaar: ad.slice(-4), bank: { acc, ifsc, name: text(p.bank, 60) }, uan: uan || null, esi: null, pfno: null, agreed: x.now, kyc: Object.fromEntries(Object.keys(KYC).map(k => [k, { s: k === 'aadhaar' && ad || k === 'pan' && pan ? 'received' : 'none', t: x.now }])), steps: { form: x.now } });
    x.log(`Registered ${name}`, s.id, a.id); return { id: s.id };
  }],
  'staff.step': [HR, (x, p) => {
    const s = x.edit('staff', p.id), v = text(p.value).replace(/\s/g, ''); s.steps = { ...s.steps };
    if (p.step === 'pf') { s.pfno = x.need(p.value, 'value', 'Enter the PF member ID.', 30).toUpperCase(); s.steps.pf = x.now; } else if (p.step === 'uan') { if (!R.validUan(v)) x.no('A UAN has 12 digits.', 'value'); s.uan = v; s.steps.uan = x.now; } else if (p.step === 'esi') { if (p.skip) s.esi = 'Not covered'; else { if (!R.validEsi(v)) x.no('An ESI insurance number has 10 digits.', 'value'); s.esi = v; } s.steps.esi = x.now; }
    else if (p.step === 'pass') { if (!isDate(p.pass) || p.pass < x.today) x.no('Enter the entry pass expiry date.', 'pass'); if (!isDate(p.train)) x.no('Enter when the training must be repeated.', 'train'); s.pass = p.pass; s.train = p.train; s.steps.pass = x.now; }
    else if (p.step === 'ready') { const miss = [['kyc', R.kycDone(s)], ['pf', s.pfno], ['uan', s.uan], ['esi', s.esi], ['pass', s.pass]].filter(m => !m[1]); if (miss.length) x.no('Finish every step before the person starts.'); if (!['M', 'A', 'N'].includes(p.shift)) x.no('Choose the usual shift.', 'shift'); s.shift = p.shift; s.off = +p.off || 0; s.status = 'active'; s.steps.ready = x.now; } else x.no('Unknown step.');
    x.log(`${{ pf: 'Recorded PF enrolment', uan: 'Recorded the UAN', esi: 'Recorded ESI registration', pass: 'Recorded entry pass and training', ready: 'Marked ready for duty' }[p.step]} for ${s.name}`, s.id, s.ap); if (p.step === 'ready') x.tell({ role: 'supervisor', ap: s.ap }, `${s.name} joins your team`, 'roster');
  }],
  'staff.save': [HR, (x, p) => { const s = x.edit('staff', p.id); for (const k of ['phone', 'email', 'address', 'nominee', 'job']) if (k in p) s[k] = text(p[k], 200); if (p.phone && !R.validPhone(p.phone)) x.no('Enter a 10-digit mobile number.', 'phone'); for (const k of ['pass', 'train']) if (p[k]) { if (!isDate(p[k])) x.no('Enter a full date.', k); s[k] = p[k]; } if (p.shift) { s.shift = p.shift; s.off = +p.off; } if ('basic' in p) s.pay = { basic: +p.basic || 0, hra: +p.hra || 0, allow: +p.allow || 0 }; x.log(`Updated ${s.name}’s details`, s.id, s.ap); }],
  'staff.leave': [HR, (x, p) => { const s = x.edit('staff', p.id); if (!isDate(p.date)) x.no('Enter the last working day.', 'date'); s.status = 'left'; s.left = p.date; for (const u of R.all(x.S, 'users')) if (u.emp === s.id) x.edit('users', u.id).off = true; x.log(`Recorded that ${s.name} left on ${dayFull(p.date)}`, s.id, s.ap); }],
  'kyc.set': [HR, (x, p) => { const s = x.edit('staff', p.emp), k = KYC[p.item]; if (!k || !KYC_STATUS[p.s]) x.no('Choose a status.', 's'); if (['sent', 'verified'].includes(p.s) && p.item === 'police') x.need(p.ref, 'ref', 'Enter the reference number.'); if (p.s === 'failed') x.need(p.note, 'note', 'Say why it was not cleared.'); s.kyc = { ...s.kyc, [p.item]: { s: p.s, ref: text(p.ref, 40), note: text(p.note, 200), t: x.now, by: x.u.name } }; if (R.kycDone(s) && s.steps && !s.steps.kyc) s.steps = { ...s.steps, kyc: x.now }; x.log(`${k.n} for ${s.name}: ${KYC_STATUS[p.s].toLowerCase()}${p.ref ? `, reference ${text(p.ref, 40)}` : ''}`, s.id, s.ap); }],

  /* ---------- salary ---------- */
  'pay.run': [HR, (x, p) => {
    if (!/^\d{4}-\d{2}$/.test(p.m) || p.m > monthOf(x.today)) x.no('Choose a month up to this one.'); if (x.S.payruns[p.m]?.status === 'published') x.no(`${monthName(p.m)} is already published.`);
    const team = R.all(x.S, 'staff').filter(s => s.status !== 'joining' && s.joined <= `${p.m}-31` && (!s.left || s.left >= `${p.m}-01`)); for (const s of team) { const id = `${s.id}|${p.m}`, old = x.S.payslips[id]; x.put('payslips', { id, ...R.salary(x.S, s, p.m, x.now, { other: old?.other, cut: old?.cut }), other: old?.other || 0, cut: old?.cut || 0, published: false }); }
    x.put('payruns', { id: p.m, status: 'draft', t: x.now, by: x.u.name, n: team.length }); x.log(`Calculated salaries for ${monthName(p.m)}`, p.m, null); return { n: team.length };
  }],
  'pay.adjust': [HR, (x, p) => { const o = x.S.payslips[p.id]; if (!o || o.published) x.no('A published payslip cannot be changed.'); const s = x.S.staff[o.emp], other = Math.max(0, Math.round(+p.other || 0)), cut = Math.max(0, Math.round(+p.cut || 0)); x.put('payslips', { id: o.id, ...R.salary(x.S, s, o.m, x.now, { other, cut }), other, cut, why: text(p.why, 120), published: false }); x.log(`Adjusted ${s.name}’s pay for ${monthName(o.m)}`, s.id, s.ap); }],
  'pay.publish': [HR, (x, p) => {
    const r = x.edit('payruns', p.m); if (r.status !== 'draft') x.no('This month is already published.'); if (p.m >= monthOf(x.today)) x.no(`${monthName(p.m)} has not ended yet. Publish it after the last day.`); const slips = R.all(x.S, 'payslips').filter(q => q.m === p.m);
    for (const q of slips) { x.edit('payslips', q.id).published = x.now; x.tell({ emp: q.emp, ap: q.ap }, `Your payslip for ${monthName(p.m)} is ready`, 'pay'); } r.status = 'published'; r.done = x.now;
    for (const a of R.live(x.S)) for (const k of ['wage', 'slip', 'pf', 'esi', 'clra']) if (!R.all(x.S, 'docs').some(d => d.ap === a.id && d.type === k && d.period === p.m)) ACTIONS['doc.add'][1](x, { ap: a.id, type: k, period: p.m, made: k, access: k === 'slip' ? 'view' : 'download' });
    x.log(`Published ${slips.length} payslips for ${monthName(p.m)}`, p.m, null);
  }],

  /* ---------- setup ---------- */
  'setup.targets': [TOP, (x, p) => { const m = x.edit('setup', 'main'); for (const k in m.targets) { const v = +p[k]; if (!(v > 0 && v <= (k === 'csat' ? 5 : 100))) x.no('Enter a number in range.', k); m.targets = { ...m.targets, [k]: v }; } for (const k in m.reach) { const v = +p[`m-${k}`]; if (!(v >= 1 && v <= 120)) x.no('Enter minutes from 1 to 120.', `m-${k}`); m.reach = { ...m.reach, [k]: v }; } x.log('Changed the service targets', 'Setup', null); }],
  'setup.escalation': [TOP, (x, p) => { const m = x.edit('setup', 'main'), e = structuredClone(m.escalation), rd = (k, l) => { const v = [0, 1, 2].map(i => +p[`${k}-${i}`]); if (v.some(n => !(n > 0)) || v[0] >= v[1] || v[1] >= v[2]) x.no(`Each level needs more hours than the one before (${l}).`, `${k}-0`); return v; }; e.complaint = rd('complaint', 'complaints'); for (const k in e.incident) e.incident[k] = rd(k, `${k} incidents`); m.escalation = e; m.levels = [0, 1, 2].map(i => x.need(p[`l-${i}`], `l-${i}`, 'Name this level.', 40)); x.log('Changed the escalation times', 'Setup', null); }],
  'setup.payroll': [HR, (x, p) => { const m = x.edit('setup', 'main'), y = structuredClone(m.payroll); for (const k of ['pf', 'eps', 'esiEmp', 'esiEr', 'edli', 'admin']) { const v = +p[k]; if (!(v >= 0 && v <= 30)) x.no('Enter a percentage from 0 to 30.', k); y[k] = v; } for (const k of ['ceiling', 'esiCeiling']) if (!(+p[k] >= 1000)) x.no('Enter a monthly amount.', k); if (+p.ceiling !== y.ceilings[0][1]) y.ceilings = [[monthOf(x.today), +p.ceiling], ...y.ceilings.filter(c => c[0] !== monthOf(x.today))]; y.esiCeiling = +p.esiCeiling; m.payroll = y; x.log('Changed the salary rates', 'Setup', null); }],
  'airport.save': [TOP, (x, p) => {
    const id = text(p.id, 3).toUpperCase(); if (!/^[A-Z]{3}$/.test(id)) x.no('Use the 3-letter airport code.', 'id'); const la = +p.lat, ln = +p.lng, r = +p.radius; if (!(la > 6 && la < 38) || !(ln > 68 && ln < 98)) x.no('Enter the position as decimal degrees, such as 9.8345 and 78.0934.', la > 6 && la < 38 ? 'lng' : 'lat'); if (!(r >= 100 && r <= 5000)) x.no('Use 100 to 5000 metres.', 'radius'); const old = x.S.airports[id]; if (!p.edit && old) x.no('This airport is already in the list.', 'id');
    x.put('airports', { ...old, id, name: x.need(p.name, 'name', 'Enter the city name.', 40), state: text(p.state, 40), lat: la, lng: ln, radius: r, status: p.status === 'live' ? 'live' : 'starting', min: { M: Math.max(0, +p.M || 0), A: Math.max(0, +p.A || 0), N: Math.max(0, +p.N || 0) }, pt: { above: +p.ptAbove || 0, amount: +p.ptAmount || 0 } }); x.log(old ? `Updated ${p.name} airport` : `Added ${p.name} airport`, id, id);
  }],
  'schedule.save': [TOP, (x, p) => { const a = x.airport(p.ap), to = text(p.to, 400).split(/[\s,;]+/).filter(Boolean); if (!to.length || to.some(e => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) x.no('Enter one or more email addresses, separated by commas.', 'to'); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.hour || '')) x.no('Enter a time like 20:00.', 'hour'); const s = p.id ? x.edit('schedules', p.id) : { id: x.next('T'), last: x.now }; Object.assign(s, { ap: a.id, report: p.report, every: p.every, hour: p.hour, to, on: p.on !== false }); x.put('schedules', s); x.log(`Set ${p.every} email report for ${a.name}`, s.id, a.id); }],
  'schedule.del': [TOP, (x, p) => { const s = x.S.schedules[p.id]; if (!s) x.no('This report is already removed.'); x.drop('schedules', p.id); x.log('Removed an email report', p.id, s.ap); }],
  'user.save': [TOP, (x, p) => { const id = text(p.id, 40).toLowerCase(); if (!/^[a-z0-9._-]{3,40}$/.test(id)) x.no('Use 3 or more letters or numbers, with no spaces.', 'id'); const old = x.S.users[id]; if (!p.edit && old) x.no('That login ID is taken.', 'id'); if (!ROLES[p.role]) x.no('Choose a role.', 'role'); const one = ['supervisor', 'client', 'staff'].includes(p.role); if (one && !x.S.airports[p.ap]) x.no('Choose the airport.', 'ap'); if (p.role === 'staff' && x.S.staff[p.emp]?.ap !== p.ap) x.no('Choose the employee this login belongs to.', 'emp'); if (id === x.u.id && (p.role !== 'management' || p.off)) x.no('You cannot remove your own management access.'); x.put('users', { ...old, id, name: x.need(p.name, 'name', 'Enter the person’s name.', 80), role: p.role, ap: one ? p.ap : null, emp: p.role === 'staff' || p.emp ? p.emp || null : null, off: !!p.off, since: old?.since || x.now }); x.log(`${old ? 'Updated' : 'Created'} login ${id}, ${ROLES[p.role].n.toLowerCase()}`, id, null); }],
  'key.off': [TOP, (x, p) => { const k = x.edit('keys', p.id); k.off = x.now; x.log(`Turned off the connection “${k.name}”`, k.id, null); }],
  'board.save': [ALL, (x, p) => { x.put('setup', { id: `board-${x.u.id}`, tiles: (p.tiles || []).slice(0, 12).map(t => text(t, 40)) }); }],
  'notice.read': [ALL, (x) => { for (const n of R.all(x.S, 'notices')) if (x.sees('notices', n) && !n.read?.[x.u.id]) { const c = x.edit('notices', n.id); c.read = { ...c.read, [x.u.id]: x.now }; } }],

  /* ---------- run by the clock ---------- */
  'system.tick': [['system'], (x) => {
    const g = R.cfg(x.S), y = addDays(x.today, -1);
    for (const a of R.live(x.S)) {
      for (const s of R.crew(x.S, a.id)) for (const d of [y, x.today]) { const k = R.status(x.S, s, d, x.now), id = `${s.id}|${d}`; if (k.k === 'absent' && !x.S.attendance[id]) { x.put('attendance', { id, emp: s.id, ap: a.id, date: d, c: k.h.c, s: k.h.start, e: k.h.end, absent: x.now }); x.log(`${s.name} marked absent for the ${k.h.n.toLowerCase()} shift`, s.id, a.id, null, 'attendance'); if (x.now < k.h.end) x.tell({ role: 'supervisor', ap: a.id }, `${s.name} has not come for the ${k.h.n.toLowerCase()} shift. Find cover.`, 'attendance', 'bad'); } }
      if (!x.S.daily[`${a.id}|${y}`]) x.put('daily', R.rollup(x.S, a.id, y));
    }
    for (const c of [...R.all(x.S, 'cases').filter(c => c.kind === 'complaint'), ...R.all(x.S, 'incidents')]) if (R.isOpen(c) && R.levelNow(x.S, c, x.now) > (c.level || 0)) x.raise(x.edit(c.sev ? 'incidents' : 'cases', c.id), 'Time limit passed', R.levelNow(x.S, c, x.now));
    for (const v of R.all(x.S, 'visits')) if (v.status === 'expected' && !v.warned && v.t - x.now < 30 * MIN && v.t > x.now - HOUR) { x.edit('visits', v.id).warned = x.now; const past = R.pastVisits(x.S, v.vip, v.t).length; x.tell({ role: 'supervisor', ap: v.ap }, `${x.S.vips[v.vip].name} is due at ${clock(v.t)}${past ? `, visit number ${past + 1}` : ''}`, `vip-${v.id}`, 'vip'); }
    const m = x.S.setup.seq; if (m.checked !== x.today) { x.edit('setup', 'seq').checked = x.today; for (const a of R.live(x.S)) { const c = R.compliance(x.S, a.id, x.today), n = c.bad.length + c.soon.length; if (n) x.tell({ role: 'hr' }, `${a.name}: ${n} ${n === 1 ? 'document needs' : 'documents need'} attention`, 'compliance'); } const cut = x.now - g.photoDays * DAY; for (const f of R.all(x.S, 'files')) if (['selfie', 'grooming'].includes(f.kind) && f.t < cut) x.drop('files', f.id); }
  }],
  'system.note': [['system'], (x, p) => { x.log(text(p.what, 200), p.ref, p.ap, p.who, p.area || 'setup'); }],
  'system.key': [['system'], (x, p) => { const id = x.next('K'); x.put('keys', { id, name: text(p.name, 60), hint: p.hint, hash: p.hash, scopes: p.scopes, made: x.now, by: p.by }); x.log(`Created the connection “${text(p.name, 60)}”`, id, null, p.by, 'setup'); return { id }; }],
  'system.mail': [['system'], (x, p) => { const s = x.edit('schedules', p.id); s.last = p.t; const id = x.next('O'); x.put('outbox', { id, ap: s.ap, t: x.now, to: p.to, subject: p.subject, sent: !!p.sent, why: p.why || '' }); if (!p.sent) x.tell({ role: 'management' }, `An email report was not sent. ${p.why}.`, 'setup', 'bad'); }],
  'flight.put': [['system'], (x, p) => { const id = `${text(p.ap, 3)}|${text(p.flight, 10)}|${text(p.date, 10)}`; if (!x.S.airports[p.ap] || !p.flight || !isDate(p.date)) x.no('Send ap, flight and date.'); x.put('flights', { id, ap: p.ap, flight: text(p.flight, 10), date: p.date, time: text(p.time, 5), to: text(p.to, 20).toUpperCase(), gate: text(p.gate, 4), status: text(p.status, 16) || 'On time', t: x.now }); }],
};

// Runs one action. If it refuses, every record is put back as it was.
export function run(S, u, name, p = {}, { now = Date.now(), sees } = {}) {
  const A = ACTIONS[name]; if (!A) throw new Refusal('This action does not exist.'); if (!A[0].includes(u.role)) throw new Refusal('Your login does not allow this.');
  const was = new Map(), keep = (c, id) => { const k = `${c}/${id}`; if (!was.has(k)) was.set(k, [c, id, S[c][id]]); };
  const x = {
    S, u, now, today: iso(now),
    no(m, f) { throw new Refusal(m, f); },
    need(v, f, m, max) { const t = text(v, max); if (!t) x.no(m, f); return t; },
    put(c, d) { keep(c, d.id); S[c][d.id] = d; return d; },
    edit(c, id) { const d = S[c][id]; if (!d) x.no('That record no longer exists.'); if (d.ap) x.reach(d.ap); if (was.has(`${c}/${id}`) && was.get(`${c}/${id}`)[2] !== d) return d; return x.put(c, structuredClone(d)); },
    drop(c, id) { keep(c, id); delete S[c][id]; },
    next(k) { const q = x.edit('setup', 'seq'); q[k] = (q[k] || 1) + 1; return `${k}${q[k]}`; },
    reach(ap) { if (['supervisor', 'client', 'staff'].includes(u.role) && ap !== u.ap) x.no('That belongs to another airport.'); },
    same(a, b) { if (a !== b) x.no('They work at different airports.'); },
    airport(id) { const a = S.airports[id || u.ap]; if (!a) x.no('Choose an airport.', 'ap'); x.reach(a.id); return a; },
    staff(id) { const s = S.staff[id]; if (!s) x.no('Choose a person.', 'emp'); x.reach(s.ap); return s; },
    self() { const s = S.staff[u.emp]; if (!s) x.no('This login is not linked to an employee.'); return s; },
    keyed(d) { if (u.role === 'passenger' && !u.keys?.includes(d.key)) x.no('That record belongs to someone else.'); if (u.role === 'client' && d.by !== u.id) x.no('Only the person who raised it can do this.'); },
    unclosed(n) { if (n.status === 'closed') x.no('This incident is closed.'); },
    sees: (c, d) => sees ? !!sees(u, c, d, S) : true,
    photo(id, kind, m) { if (id === 'sample' && S.setup.main.sample) return 'sample'; const f = S.files[id]; if (!f || f.by !== u.id) x.no(m || 'Add the photo again.', kind); if (f.kind !== kind) x.edit('files', id).kind = kind; return id; },
    place(a, p) { const q = { lat: +p.lat, lng: +p.lng, acc: Math.round(+p.acc || 0) }; if (!p.lat || !Number.isFinite(q.lat) || !Number.isFinite(q.lng)) x.no('We need your location to record attendance.', 'place'); if (p.mode === 'sample' && !S.setup.main.sample) x.no('Turn on location and try again.', 'place'); const dist = R.metres(a, q); if (!R.inside(a, q)) x.no(`You are ${dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist} m`} from ${a.name} airport. Go inside the airport area to continue.`, 'place'); return { ...q, dist, mode: p.mode === 'sample' ? 'sample' : 'gps' }; },
    open(kind, d) { const c = x.put('cases', { id: x.next('C'), key: d.key || code(12), kind, status: kind === 'complaint' ? 'open' : 'new', level: 0, t: now, msgs: [], ...d }); x.log(`Sent a ${CASE_KINDS[kind].toLowerCase()}`, c.id, c.ap, d.name, 'case'); x.tell({ role: 'supervisor', ap: c.ap }, `${CASE_KINDS[kind]} from ${c.name}`, 'feedback', kind === 'complaint' ? 'bad' : ''); if (kind === 'appreciation' && c.emp) x.tell({ emp: c.emp, ap: c.ap }, `${c.name} thanked you`, 'today'); return c; },
    raise(c, why, to) { const l = R.cfg(S).levels, n = to ?? (c.level || 0) + 1; if (n > 2) x.no('This is already with the highest level.'); c.level = n; (c.notes ||= []).push({ who: why, t: now, text: `Moved to ${l[n]}` }); x.log(`Moved to ${l[n]}`, c.id, c.ap, null, c.sev ? 'incident' : 'case'); x.tell({ role: 'management' }, `${c.id} moved to ${l[n]}: ${c.title || c.text.slice(0, 60)}`, c.sev ? `incident-${c.id}` : 'feedback', 'bad'); },
    step(n, s) { n.status = s; n.steps.push({ s, t: now, who: u.name }); },
    visit(a, r) { if (!isDate(r.date) || !/^\d\d:\d\d$/.test(r.time || '')) x.no('Each row needs a date and a time.'); const nm = x.need(r.name, 'name', 'Each row needs a name.', 80); let g = matchVip(R.all(S, 'vips'), nm, r.org); const known = !!g; if (!g) g = x.put('vips', { id: x.next('G'), name: nm, post: text(r.post, 80), org: text(r.org, 80), food: '', drink: '', special: '', since: now }); const v = x.next('V'); x.put('visits', { id: v, ap: a.id, vip: g.id, t: at(r.date, r.time), dir: r.dir === 'departure' ? 'departure' : 'arrival', flight: text(r.flight, 10).toUpperCase(), party: Math.max(1, +r.party || 1), staff: null, status: 'expected' }); return known && R.pastVisits(S, g.id).length > 0; },
    log(what, ref, ap, who, area) { const q = x.edit('setup', 'seq'); q.log = (q.log || 0) + 1; x.put('log', { id: `n${String(q.log).padStart(8, '0')}`, t: now, ap: ap || null, who: who || (u.role === 'system' ? 'System' : u.name), role: u.role, area: area || (name.startsWith('system') ? 'case' : name.split('.')[0].replace('airport', 'setup').replace('schedule', 'setup').replace('user', 'setup').replace('key', 'setup')), what, ref: ref || null }); },
    tell(to, message, link, tone) { const q = x.edit('setup', 'seq'); q.note = (q.note || 0) + 1; x.put('notices', { id: `m${String(q.note).padStart(8, '0')}`, t: now, ap: to.ap || null, role: to.role || null, emp: to.emp || null, text: message, link: link || null, tone: tone || '' }); },
  };
  try { const result = A[1](x, p) || {}; return { result, changes: [...was.values()].map(([c, id]) => [c, id, S[c][id] ?? null]) }; }
  catch (e) { for (const [c, id, d] of was.values()) d === undefined ? delete S[c][id] : S[c][id] = d; throw e; }
}
