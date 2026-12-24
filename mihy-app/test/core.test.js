import test from 'node:test';
import assert from 'node:assert/strict';
import { sample } from '../public/core/sample.js';
import { run, ACTIONS } from '../public/core/actions.js';
import { scope, visible } from '../public/core/access.js';
import * as R from '../public/core/rules.js';
import { at, addDays, iso, MIN, HOUR, DAY, monday, addMonths, monthOf } from '../public/core/time.js';
import { matchVip, likeness } from '../public/core/names.js';

const NOON = at('2026-12-24', '12:20'), users = S => S.users, go = (S, id, name, p, now = NOON) => run(S, typeof id === 'string' ? S.users[id] : id, name, p, { now, sees: visible });
const refuse = (f, m) => assert.throws(f, e => e.name === 'Refusal' && (!m || m.test(e.message)));
const guest = { id: 'guest', role: 'passenger', name: 'Passenger', keys: [] };

test('sample day is quick, repeatable and complete at any hour', () => {
  for (const hm of ['00:05', '03:40', '06:10', '09:00', '13:55', '14:20', '18:30', '22:15', '23:55']) {
    const now = at('2026-12-24', hm), S = sample(now); assert.equal(R.live(S).length, 5); assert.equal(R.all(S, 'airports').length, 10);
    assert.deepEqual(JSON.stringify(sample(now)).length, JSON.stringify(S).length);
    for (const a of R.live(S)) assert.ok(R.onDuty(S, a.id, now).length >= 1, `${a.id} has people on duty at ${hm}`);
    const w = R.onDuty(S, 'CJB', now).filter(s => R.working(S, s, now).groom.status === 'waiting'); assert.ok(w.length >= 1, `photos to check at ${hm}`);
    const quiet = run(S, { id: 'system', role: 'system' }, 'system.tick', {}, { now }).changes.filter(c => c[0] !== 'setup' && c[0] !== 'visits' && c[0] !== 'files'); assert.deepEqual(quiet.map(c => c.slice(0, 2)), [], `nothing overdue at ${hm}`);
  }
  for (const d of ['2027-01-03', '2027-03-01', '2028-02-29']) assert.ok(R.all(sample(at(d, '10:00')), 'payslips').length > 100);
});

test('time in needs the right place, photos and a shift', () => {
  const S = sample(NOON), f = (id, kind) => (S.files[id] = { id, kind, by: 'employee', t: NOON }), here = { lat: 11.0302, lng: 77.0436, acc: 12 };
  f('a', 'selfie'); f('b', 'grooming');
  refuse(() => go(S, 'employee', 'attendance.in', { selfie: 'a', groom: 'b' }), /location/); refuse(() => go(S, 'employee', 'attendance.in', { lat: 11.3, lng: 77.0436, selfie: 'a', groom: 'b' }), /km from Coimbatore/);
  refuse(() => go(S, 'employee', 'attendance.in', { ...here, groom: 'b' }), /selfie/); S.files.x = { id: 'x', by: 'someone', kind: 'selfie' }; refuse(() => go(S, 'employee', 'attendance.in', { ...here, selfie: 'x', groom: 'b' }), /selfie/);
  const { changes } = go(S, 'employee', 'attendance.in', { ...here, selfie: 'a', groom: 'b', checks: [1, 1, 1, 1] }); assert.ok(changes.some(c => c[0] === 'attendance')); const a = S.attendance['E1002|2026-12-24']; assert.equal(a.in.t, NOON); assert.equal(a.groom.status, 'waiting');
  refuse(() => go(S, 'employee', 'attendance.in', { ...here, selfie: 'a', groom: 'b' }), /already/); assert.equal(R.status(S, S.staff.E1002, '2026-12-24', NOON).k, 'on');
  refuse(() => go(S, 'supervisor', 'groom.decide', { id: a.id, ok: false }), /fixing/); go(S, 'supervisor', 'groom.decide', { id: a.id, ok: false, note: 'Badge missing' }); go(S, 'employee', 'groom.redo', { groom: 'b', checks: [1, 1, 1, 1] }); go(S, 'supervisor', 'groom.decide', { id: a.id, ok: true }); assert.equal(S.attendance[a.id].groom.status, 'approved');
  go(S, 'employee', 'attendance.out', { ...here, selfie: 'a' }, NOON + 8 * HOUR); assert.equal(R.status(S, S.staff.E1002, '2026-12-24', NOON + 9 * HOUR).k, 'done');
});

test('night shift belongs to the day it started', () => {
  const S = sample(at('2026-12-24', '22:20')), s = R.crew(S, 'CJB').find(s => s.shift === 'N' && R.shift(S, s, '2026-12-24').c === 'N'), late = at('2026-12-25', '02:00');
  assert.equal(R.dutyDay(S, s, late), '2026-12-24'); assert.equal(R.dutyDay(S, s, at('2026-12-25', '12:00')), '2026-12-25');
});

test('a person who does not come is marked absent and cover can be called', () => {
  const now = at('2026-12-24', '14:10'), S = sample(now), s = R.crew(S, 'CJB').find(s => s.id !== 'E1002' && R.status(S, s, '2026-12-24', now).k === 'awaited'); assert.ok(s); const sys = { id: 'system', role: 'system' }, t = now + 25 * MIN;
  const c = run(S, sys, 'system.tick', {}, { now: t }).changes; assert.ok(c.some(x => x[0] === 'attendance' && x[2].emp === s.id && x[2].absent)); assert.ok(c.some(x => x[0] === 'notices' && x[2].text.includes(s.name)));
  assert.equal(run(S, sys, 'system.tick', {}, { now: t + MIN }).changes.filter(x => x[0] === 'attendance').length, 0); const cover = R.covers(S, 'CJB', '2026-12-24', 'A', monday('2026-12-24'))[0]; if (cover) { go(S, 'supervisor', 'roster.cover', { emp: cover.id, away: s.id, date: '2026-12-24' }, t); assert.equal(R.shift(S, S.staff[cover.id], '2026-12-24').start, R.shift(S, s, '2026-12-24').start); }
});

test('client approves or sends back attendance', () => {
  const S = sample(NOON), d = '2026-12-23', emp = R.crew(S, 'CJB')[1].id; refuse(() => go(S, 'client', 'sheet.decide', { date: d, back: { [emp]: '' } }), /reason/); go(S, 'client', 'sheet.decide', { date: d, back: { [emp]: 'Wrong time' } }); assert.equal(S.sheets[`CJB|${d}`].status, 'returned');
  refuse(() => go(S, 'supervisor', 'attendance.mark', { emp, date: d, in: '06:05', out: '14:00' }), /why/i); const s2 = R.crew(S, 'CJB').find(s => R.shift(S, s, d).c === 'M'); go(S, 'supervisor', 'attendance.mark', { emp: s2.id, date: d, in: '06:05', out: '14:00', why: 'Gate log checked' }); go(S, 'supervisor', 'sheet.send', { ap: 'CJB', date: d }); go(S, 'client', 'sheet.decide', { date: d, back: {} }); assert.equal(S.sheets[`CJB|${d}`].status, 'approved');
  refuse(() => go(S, 'supervisor', 'attendance.mark', { emp: s2.id, date: d, in: '06:15', why: 'x' }), /approved/); refuse(() => go(S, 'supervisor', 'sheet.send', { ap: 'CJB', date: '2026-12-24' }), /on shift|start/); refuse(() => go(S, 'supervisor', 'sheet.send', { ap: 'PAT', date: d }), /another airport/);
});

test('leave: balance, clash, approval writes the roster', () => {
  const S = sample(NOON), b = R.leaveBalance(S, 'E1002', 2026).find(x => x.k === 'CL'); assert.equal(b.used, 2); refuse(() => go(S, 'employee', 'leave.apply', { kind: 'CL', from: '2026-12-26', to: '2027-01-20', why: 'x' }), /days left/);
  const { result } = go(S, 'employee', 'leave.apply', { kind: 'EL', from: '2026-12-28', to: '2026-12-29', why: 'Trip' }); refuse(() => go(S, 'employee', 'leave.apply', { kind: 'EL', from: '2026-12-29', to: '2026-12-30', why: 'Trip' }), /already have leave/); refuse(() => go(S, 'supervisor', 'leave.decide', { id: result.id, ok: false }), /reason/); go(S, 'supervisor', 'leave.decide', { id: result.id, ok: true }); assert.equal(R.shift(S, S.staff.E1002, '2026-12-28').c, 'L'); assert.equal(R.muster(S, S.staff.E1002, '2026-12-28', at('2026-12-29')), 'EL');
});

test('roster gaps are filled without breaking rest or weekly offs', () => {
  const S = sample(NOON), wk = addDays(monday('2026-12-24'), 7); for (const a of R.live(S)) { const before = R.gaps(S, a, wk, addDays(wk, 6)).length, r = go(S, 'management', 'roster.fill', { ap: a.id, monday: wk }).result, after = R.gaps(S, a, wk, addDays(wk, 6)).length; assert.equal(after, r.left); assert.ok(after <= before); assert.deepEqual(R.restBreaks(S, a.id, wk), []); } assert.equal(R.gaps(S, S.airports.CJB, wk, addDays(wk, 6)).length, 0);
});

test('salary follows attendance, PF ceiling change and ESI limit', () => {
  const S = sample(NOON), s = { ...S.staff.E1002, pay: { basic: 14000, hra: 4000, allow: 2000 } }; S.staff.E1002 = s;
  const p = R.salary(S, s, '2026-11', NOON), f = p.paid / 30; assert.equal(p.gross, Math.round(14000 * f) + Math.round(4000 * f) + Math.round(2000 * f)); assert.equal(p.pf, Math.round(p.wage * .12)); assert.equal(p.er.pf + p.er.eps, p.pf); assert.equal(p.net, p.gross - p.pf - p.esi - p.pt - p.cut); assert.equal(p.esi, Math.ceil(p.gross * .0075 - 1e-6)); assert.ok(p.wage >= p.gross / 2 - 1);
  const hi = { ...s, pay: { basic: 40000, hra: 0, allow: 0 } }; S.staff.E1002 = hi; assert.equal(R.salary(S, hi, '2026-11', NOON).pf, 3000 * Math.min(1, R.salary(S, hi, '2026-11', NOON).gross / 25000 >= 1 ? 1 : 0)); assert.equal(R.salary(S, hi, '2026-11', NOON).esi, 0); assert.ok(R.salary(S, hi, '2026-09', NOON).pf <= 1800);
  assert.equal(R.salary(S, { ...s, status: 'active', joined: '2026-11-16' }, '2026-11', NOON).paid <= 15, true); const line = R.ecr(S, [p]).split('#~#'); assert.equal(line.length, 11); assert.equal(line[0], s.uan);
});

test('payroll: draft, adjust, publish once, creates statutory records', () => {
  const now = at('2027-01-02', '11:00'), S = sample(now), m = '2026-12'; go(S, 'hr', 'pay.run', { m }, now); const id = 'E1002|2026-12', before = S.payslips[id].net; go(S, 'hr', 'pay.adjust', { id, other: 500, cut: 0 }, now); assert.ok(S.payslips[id].net > before); refuse(() => go(S, 'supervisor', 'pay.publish', { m }, now), /login/); assert.equal(scope(S, S.users.employee).payslips[id], undefined); go(S, 'hr', 'pay.publish', { m }, now); assert.ok(scope(S, S.users.employee).payslips[id]);
  refuse(() => go(S, 'hr', 'pay.publish', { m }, now), /already/); refuse(() => go(S, 'hr', 'pay.adjust', { id, other: 1 }, now), /published/); assert.equal(R.all(S, 'docs').filter(d => d.ap === 'CJB' && d.period === m).length, 5); go(S, 'hr', 'pay.run', { m: '2027-01' }, now); refuse(() => go(S, 'hr', 'pay.publish', { m: '2027-01' }, now), /not ended/);
});

test('repeat VIP guests are recognised through titles, initials and spelling', () => {
  const S = sample(NOON), V = R.all(S, 'vips'); for (const n of ['Smt Malini Subbaiah', 'Justice M. Subbaiah', 'MALINI SUBBAIH', 'Hon. Justice Malini Subbaiah']) assert.equal(matchVip(V, n)?.id, 'G1', n); for (const n of ['Malini Reddy', 'M', 'Justice', 'R. Subramaniam', 'Devendra Joshi']) assert.equal(matchVip(V, n), null, n); assert.ok(likeness('Dr. Ayesha Farooqui', 'Ayesha Faruqui') > .82);
  const r = go(S, 'supervisor', 'visit.import', { ap: 'CJB', rows: [{ date: '2026-12-25', time: '10:15', name: 'Justice Malini Subbaiah', flight: '6e 11', dir: 'arrival' }, { date: '2026-12-25', time: '11:00', name: 'Dr. Unseen Guest' }] }).result; assert.deepEqual(r, { n: 2, repeat: 1 }); assert.ok(R.pastVisits(S, 'G1').length >= 4);
  refuse(() => go(S, 'supervisor', 'visit.import', { ap: 'CJB', rows: [{ date: '2026-12-25', time: 'soon', name: 'X' }] }), /date and a time/); assert.equal(R.all(S, 'visits').some(v => S.vips[v.vip] === undefined), false);
});

test('complaints climb the levels, close, reopen', () => {
  const S = sample(NOON), { result } = go(S, guest, 'case.new', { ap: 'CJB', kind: 'complaint', name: 'A Guest', text: 'Long wait' }), sys = { id: 'system', role: 'system' }; run(S, sys, 'system.tick', {}, { now: NOON + 5 * HOUR }); assert.equal(S.cases[result.id].level, 1); run(S, sys, 'system.tick', {}, { now: NOON + 25 * HOUR }); assert.equal(S.cases[result.id].level, 2);
  refuse(() => go(S, 'client', 'case.close', { id: result.id, text: 'x' }), /login/); go(S, 'supervisor', 'case.close', { id: result.id, text: 'Sorry, fixed.' }); refuse(() => go(S, guest, 'case.reopen', { id: result.id, text: 'No' }), /someone else/); go(S, { ...guest, keys: [result.key] }, 'case.reopen', { id: result.id, text: 'Still slow' }); assert.equal(S.cases[result.id].status, 'open');
});

test('incident goes through investigation, actions, statutory filing and closure', () => {
  const S = sample(NOON), id = go(S, 'employee', 'incident.new', { type: 'Staff injury', sev: 'high', zone: 'bag', what: 'Cut finger' }).result.id; refuse(() => go(S, 'supervisor', 'incident.act', { id, kind: 'corrective', text: 'x', owner: 'y', due: '2026-12-25' }), /investigation/); refuse(() => go(S, 'supervisor', 'incident.study', { id, cause: 'Sharp edge', summary: 'Small cut', authority: 'ESIC accident report' }), /due/); go(S, 'supervisor', 'incident.study', { id, cause: 'Sharp edge', summary: 'Small cut', authority: 'ESIC accident report', fileBy: '2026-12-25' });
  go(S, 'supervisor', 'incident.act', { id, kind: 'corrective', text: 'Cover the edge', owner: 'Stores', due: '2026-12-25' }); refuse(() => go(S, 'supervisor', 'incident.close', { id, proof: 'x' }), /every action/); go(S, 'supervisor', 'incident.did', { id, act: S.incidents[id].actions[0].id }); refuse(() => go(S, 'supervisor', 'incident.close', { id, proof: 'x' }), /reference/); go(S, 'supervisor', 'incident.filed', { id, ref: 'ACC1' }); go(S, 'supervisor', 'incident.close', { id, proof: 'Checked' }); assert.equal(S.incidents[id].status, 'closed');
  const c = scope(S, S.users.client).incidents[id]; assert.equal(c.cause, undefined); assert.equal(c.what, undefined); assert.equal(c.summary, 'Small cut');
});

test('joining: checks numbers, never keeps a full Aadhaar, blocks unfinished people', () => {
  const S = sample(NOON), p = { ap: 'TRZ', name: 'New Person', phone: '9000000001', dob: '1999-01-01', joined: '2027-01-02', aadhaar: '2341 2341 2346', pan: 'abcpk1234f', ifsc: 'SBIN0001234', account: '123456789', basic: 14000, agree: true }; refuse(() => go(S, 'hr', 'staff.new', { ...p, aadhaar: '234123412340' }), /mistake/); refuse(() => go(S, 'hr', 'staff.new', { ...p, dob: '2012-01-01' }), /18/); refuse(() => go(S, 'hr', 'staff.new', { ...p, agree: false }), /agreed/);
  const id = go(S, 'hr', 'staff.new', p).result.id; assert.equal(S.staff[id].aadhaar, '2346'); assert.ok(!JSON.stringify(S).includes('234123412346')); refuse(() => go(S, 'hr', 'staff.step', { id, step: 'ready', shift: 'M' }), /every step/);
  for (const item of ['aadhaar', 'pan', 'address', 'employer']) go(S, 'hr', 'kyc.set', { emp: id, item, s: 'verified' }); refuse(() => go(S, 'hr', 'kyc.set', { emp: id, item: 'police', s: 'verified' }), /reference/); go(S, 'hr', 'kyc.set', { emp: id, item: 'police', s: 'verified', ref: 'PV1' }); go(S, 'hr', 'staff.step', { id, step: 'pf', value: 'TN1' }); go(S, 'hr', 'staff.step', { id, step: 'uan', value: '100000000999' }); go(S, 'hr', 'staff.step', { id, step: 'esi', value: '3100000999' }); go(S, 'hr', 'staff.step', { id, step: 'pass', pass: '2027-12-31', train: '2027-06-30' }); go(S, 'hr', 'staff.step', { id, step: 'ready', shift: 'M', off: 3 }); assert.equal(S.staff[id].status, 'active');
});

test('each login only receives what it may see', () => {
  const S = sample(NOON), emp = scope(S, S.users.employee), sup = scope(S, S.users.supervisor), cl = scope(S, S.users.client), hr = scope(S, S.users.hr), g = scope(S, guest);
  assert.ok(Object.values(emp.staff).every(s => s.id === 'E1002' || !s.pay && !s.phone && !s.bank)); assert.ok(Object.values(emp.attendance).every(a => a.emp === 'E1002')); assert.ok(Object.values(emp.requests).every(q => q.pin === undefined)); assert.ok(Object.values(sup.staff).every(s => s.id === 'E1001' || s.ap === 'CJB' && !s.pay && !s.pan && !s.aadhaar && !s.bank)); assert.ok(Object.values(sup.payslips).every(p => p.emp === 'E1001'));
  assert.ok(Object.values(cl.staff).every(s => s.ap === 'CJB' && !s.phone && !s.pay)); assert.equal(Object.keys(cl.vips).length + Object.keys(cl.visits).length + Object.keys(cl.payslips).length + Object.keys(cl.leaves).length, 0); assert.ok(Object.values(cl.requests).every(q => q.name === 'Passenger')); assert.equal(Object.keys(hr.vips).length + Object.keys(hr.requests).length, 0); for (const c of ['staff', 'attendance', 'users', 'vips', 'docs', 'log', 'payslips', 'requests', 'cases', 'incidents', 'files']) assert.equal(Object.keys(g[c]).length, 0, c);
  assert.ok(Object.keys(g.airports).length === 5 && Object.values(g.airports).every(a => !a.lat && !a.min)); assert.equal(g.setup.main.payroll, undefined);
  for (const [name, [roles]] of Object.entries(ACTIONS)) for (const u of ['employee', 'supervisor', 'hr', 'management', 'client']) if (!roles.includes(S.users[u].role)) refuse(() => go(S, u, name, {}), /login does not allow/);
});

test('documents: permission, versions, audit trail', () => {
  const S = sample(NOON), d = R.all(S, 'docs').find(d => d.ap === 'CJB' && d.type === 'slip'); refuse(() => go(S, 'client', 'doc.open', { id: d.id, save: true }), /view only/); go(S, 'client', 'doc.open', { id: d.id }); assert.match(Object.values(S.log).at(-1).what, /Viewed Wage slips/); go(S, 'hr', 'doc.access', { id: d.id, access: 'none' }); refuse(() => go(S, 'client', 'doc.open', { id: d.id }), /cannot open/); refuse(() => go(S, 'client', 'doc.open', { id: R.all(S, 'docs').find(d => d.ap === 'PAT').id }), /cannot open/);
  S.files.z = { id: 'z', name: 'new.pdf', size: 5, by: 'hr' }; const w = R.all(S, 'docs').find(d => d.ap === 'CJB' && d.type === 'wage'); go(S, 'hr', 'doc.add', { ap: 'CJB', type: 'wage', period: w.period, file: 'z', access: 'download' }); assert.equal(S.docs[w.id].versions.length, 1); assert.equal(S.docs[w.id].file, 'z');
});

test('a refused action leaves every record untouched', () => {
  const S = sample(NOON), before = JSON.stringify(S); refuse(() => go(S, 'supervisor', 'visit.import', { ap: 'CJB', rows: [{ date: '2026-12-25', time: '10:00', name: 'Fine Guest' }, { date: 'bad', time: '10:00', name: 'Bad' }] })); assert.equal(JSON.stringify(S), before);
});

test('passenger request from start to rating', () => {
  const S = sample(NOON), { id, key } = go(S, guest, 'request.new', { ap: 'CJB', type: 'wheel', zone: 'g1', name: 'Test' }).result, me = { ...guest, keys: [key] }, best = R.rank(S, S.requests[id], NOON).find(x => !x.b); go(S, 'supervisor', 'request.assign', { id, emp: best.s.id }); const h = { id: 'h', role: 'staff', ap: 'CJB', emp: best.s.id, name: 'H' }; refuse(() => go(S, h, 'request.reach', { id, pin: '0000' }), /PIN/); go(S, h, 'request.reach', { id, pin: S.requests[id].pin }); refuse(() => go(S, me, 'request.cancel', { id }), /already with you/); go(S, h, 'request.finish', { id }); refuse(() => go(S, guest, 'request.rate', { id, stars: 5 }), /someone else/); go(S, me, 'request.rate', { id, stars: 2, note: 'Slow' }); assert.ok(R.all(S, 'cases').some(c => c.req === id && c.kind === 'complaint'));
});

test('figures for a month add up', () => {
  const S = sample(NOON), m = R.measure(S, ['CJB'], '2026-12-01', '2026-12-24', NOON); assert.equal(m.rostered, m.present + m.absent); for (const k of ['ontime', 'coverage', 'attendance', 'grooming']) assert.ok(m[k] > 70 && m[k] <= 100, `${k} ${m[k]}`); assert.ok(m.csat > 4 && m.csat <= 5); const c = R.compliance(S, 'CJB', '2026-12-24'); assert.ok(c.score > 95, String(c.score)); assert.ok(R.compliance(S, 'IDR', '2026-12-24').bad.length >= 1);
});

test('new numbers never land on a sample record', () => {
  const S = sample(Date.now()), heads = { R: 'requests', C: 'cases', I: 'incidents', L: 'lost', LV: 'leaves', V: 'visits', G: 'vips', D: 'docs', E: 'staff', T: 'schedules', O: 'outbox', K: 'keys' };
  for (const [k, c] of Object.entries(heads)) for (let i = 1; i <= 400; i++) assert.equal(S[c][`${k}${(S.setup.seq[k] || 1) + i}`], undefined, `${c} ${k}`);
});
