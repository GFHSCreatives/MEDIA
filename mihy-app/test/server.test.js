import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { start } from '../server/server.js';
import { restore } from '../server/restore.js';
import { readBackup, list } from '../server/backup.js';
import { slot, pieces, sendDue } from '../server/mail.js';
import { at, iso, addDays } from '../public/core/time.js';

const PASS = 'sample-pass-9', dir = mkdtempSync(join(tmpdir(), 'mihy-')), env = { NODE_ENV: 'test', SAMPLE_PASSWORD: PASS }; let app, base; const open = o => start({ env, dir, port: 0, withSample: true, say() {}, timers: false, patience: 0, ...o });
before(async () => { app = await open(); base = `http://localhost:${app.port}/api/`; }); after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); });
// A small browser: keeps cookies and sends the heading our pages send
const visitor = (b = () => base) => { const jar = {}; const f = async (path, { json, method, body, headers = {}, raw } = {}) => { const r = await fetch(b() + path, { method: method || (json || body ? 'POST' : 'GET'), redirect: 'manual', headers: { 'X-Mihy': '1', cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers }, body: json ? JSON.stringify(json) : body }); for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); v ? jar[k] = v : delete jar[k]; } return raw ? r : { status: r.status, ...(await r.json()) }; }; return Object.assign(f, { jar, act: (name, p = {}) => f('act', { json: { name, p } }), login: (id, pass = PASS) => f('login', { json: { id, pass } }) }); };
const as = async id => { const v = visitor(), r = await v.login(id); assert.equal(r.status, 200, r.error); return v; };
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]), pdf = Buffer.from('%PDF-1.4\n1 0 obj\nendobj\n%%EOF');

test('a passenger sees only their own requests, and no staff records', async () => {
  const a = visitor(), b = visitor(); const r = await a.act('request.new', { ap: 'CJB', type: 'wheel', zone: 'desk', name: 'Meena' }); assert.equal(r.status, 200, r.error); const s = await a('state'), o = await b('state');
  assert.equal(Object.values(s.S.requests).length, 1); assert.equal(Object.values(o.S.requests).length, 0); for (const c of ['staff', 'attendance', 'users', 'payslips', 'vips', 'docs', 'log', 'files', 'keys', 'notices']) assert.equal(Object.keys(s.S[c]).length, 0, c);
});
test('sign-in needs the right password, stops guessing and can end', async () => {
  const v = visitor(); assert.equal((await v.login('hr', 'wrong')).status, 400); for (let i = 0; i < 8; i++) await v.login('client', 'wrong'); assert.equal((await v.login('client')).status, 429); app.S.users.client.id && (await new Promise(r => r()));
  const h = await as('hr'); assert.equal((await h('state')).me.role, 'hr'); assert.match(h.jar.mihy, /^[\w-]{43}$/); const old = { ...h.jar }; await h('logout', { method: 'POST' }); Object.assign(h.jar, old); assert.equal((await h('state')).me.role, 'passenger');
});
test('another website cannot act for a signed-in person', async () => { const m = await as('management'); assert.equal((await m('act', { json: { name: 'notice.read', p: {} }, headers: { 'X-Mihy': '' } })).status, 403); assert.equal((await m('act', { json: { name: 'notice.read', p: {} }, headers: { origin: 'https://elsewhere.example' } })).status, 403); });
test('each login can do only its own work', async () => {
  const e = await as('employee'), s = await as('supervisor'); for (const [who, name, p] of [[e, 'pay.run', { m: '2026-11' }], [e, 'user.save', { id: 'x' }], [s, 'pay.publish', { m: '2026-11' }], [s, 'setup.targets', {}], [s, 'system.tick', {}], [e, 'system.key', {}], [e, 'flight.put', {}]]) assert.ok([400, 403].includes((await who.act(name, p)).status), name);
  assert.ok((await s.act('roster.set', { emp: Object.values(app.S.staff).find(x => x.ap === 'IXM').id, date: addDays(iso(Date.now()), 2), c: 'M' })).status === 400); assert.equal((await e('newpass', { json: { id: 'management' } })).status, 403); assert.equal((await s('backups')).status, 403); assert.equal((await visitor()('push')).status, 401);
  const st = await e('state'); assert.equal(Object.values(st.S.payslips).every(p => p.emp === 'E1002'), true); assert.equal(Object.values(st.S.staff).filter(x => x.pay).length, 1); assert.equal(JSON.stringify(st).includes('"hash"'), false);
});
test('files are checked by what they hold and opened only by the right people', async () => {
  const e = await as('employee'), s = await as('supervisor'), hr = await as('hr'); const f = await e('files?kind=selfie&name=me.jpg', { body: jpg }); assert.equal(f.type, 'image/jpeg'); assert.equal((await e(`files/${f.id}`, { raw: true })).status, 200); assert.equal((await s(`files/${f.id}`, { raw: true })).status, 200); assert.equal((await visitor()(`files/${f.id}`)).status, 404);
  assert.equal((await e('files?kind=selfie&name=me.jpg', { body: Buffer.from('<script>alert(1)</script>') })).status, 400); assert.equal((await e('files?kind=statutory&name=a.pdf', { body: pdf })).status, 403); assert.equal((await e('files?kind=document&name=a.pdf&emp=E1001', { body: pdf })).status, 403); assert.equal((await e('files/..%2f..%2fmihy.db')).status, 404);
  assert.equal((await hr('files?kind=statutory&name=big.pdf', { body: Buffer.concat([pdf, Buffer.alloc(15 * 1048576)]) }).catch(() => ({ status: 413 }))).status, 413);
});
test('a view-only paper cannot be downloaded by the client, and every view is logged', async () => {
  const hr = await as('hr'), f = await hr('files?kind=statutory&name=licence.pdf', { body: pdf }), r = await hr.act('doc.add', { ap: 'CJB', type: 'licence', title: 'Test licence', expires: '2030-01-01', file: f.id, access: 'view' }); assert.equal(r.status, 200, r.error); const id = Object.values(app.S.docs).find(d => d.title === 'Test licence').id;
  app.auth.cl2 = app.auth.client; app.S.users.cl2 = { ...app.S.users.client, id: 'cl2' }; app.S.users.cl3 = { ...app.S.users.client, id: 'cl3', ap: 'IXM' }; app.auth.cl3 = app.auth.client; const c = await as('cl2'), other = await as('cl3');
  assert.equal((await c(`docs/${id}?view=1`)).file, f.id); assert.equal((await c(`docs/${id}?save=1`)).status, 400); assert.equal((await c(`docs/${id}?inline=1`, { raw: true })).headers.get('content-disposition').startsWith('inline'), true); assert.equal((await other(`docs/${id}?view=1`)).status, 404); assert.ok(Object.values(app.S.log).some(l => l.ref === id && /Viewed/.test(l.what)));
  await hr.act('doc.access', { id, access: 'none' }); assert.equal((await c(`docs/${id}?inline=1`)).status, 404); const made = Object.values(app.S.docs).find(d => d.made === 'wage' && d.ap === 'CJB' && d.access === 'download'); assert.equal(Buffer.from(await (await c(`docs/${made.id}?save=1`, { raw: true })).arrayBuffer()).subarray(0, 4).toString(), '%PDF');
});
test('screens update at once, and only with what they may see', async () => {
  const s = await as('supervisor'), e = await as('employee'); const listen = async v => { const r = await fetch(`${base}live`, { headers: { cookie: `mihy=${v.jar.mihy}` } }), g = []; (async () => { let t = ''; const d = new TextDecoder(); try { for await (const b of r.body) { t += d.decode(b, { stream: true }); for (let i; (i = t.indexOf('\n\n')) >= 0; t = t.slice(i + 2)) if (t.startsWith('data:')) g.push(JSON.parse(t.slice(5, i))); } } catch { /* closed */ } })(); return { g, stop: () => r.body.cancel().catch(() => {}) }; };
  const a = await listen(s), b = await listen(e); await visitor().act('request.new', { ap: 'CJB', type: 'wheel', zone: 'desk', name: 'Live Test' }); await (await as('hr')).act('pay.run', { m: iso(Date.now()).slice(0, 7) }); await new Promise(r => setTimeout(r, 200)); const seen = x => x.g.flatMap(m => m.changes || []);
  assert.ok(seen(a).some(([c, , d]) => c === 'requests' && d?.name === 'Live Test')); assert.equal(seen(a).some(([c]) => c === 'payslips'), false); assert.equal(seen(b).some(([c]) => c === 'payslips'), false); assert.equal(seen(b).some(([c, , d]) => c === 'requests' && d?.pin), false);
});
test('a new login must choose a password before doing anything', async () => {
  const m = await as('management'); assert.equal((await m.act('user.save', { id: 'newhr', name: 'New HR', role: 'hr' })).status, 200); const { pass } = await m('newpass', { json: { id: 'newhr' } }), n = visitor(); assert.equal((await n.login('newhr', pass)).status, 200); assert.equal((await n('state')).me.must, true); assert.equal((await n.act('notice.read')).status, 403);
  assert.equal((await n('password', { json: { old: pass, pass: 'short' } })).status, 400); assert.equal((await n('password', { json: { old: pass, pass: 'a longer secret' } })).status, 200); assert.equal((await n.act('notice.read')).status, 200); await m.act('user.save', { id: 'newhr', name: 'New HR', role: 'hr', off: true, edit: true }); assert.equal((await n('state')).me.role, 'passenger');
});
test('keys let other systems use only what they were given', async () => {
  const m = await as('management'), { key } = await m('keys', { json: { name: 'Payroll system', scopes: ['attendance', 'staff', 'flights'] } }), g = (p, o = {}) => fetch(base + p, { ...o, headers: { authorization: `Bearer ${key}` } }); const r = await (await g('v1/attendance?airport=CJB')).json(); assert.equal(r.error, undefined); assert.equal(r.people.length > 5, true); assert.equal((await g('v1/payroll')).status, 403); assert.equal((await fetch(base + 'v1/attendance')).status, 401);
  assert.equal((await g('v1/flights', { method: 'POST', body: JSON.stringify({ ap: 'CJB', flight: '6E 1', date: iso(Date.now()), time: '10:00', to: 'Delhi' }) })).status, 200); const made = await g('v1/staff', { method: 'POST', body: JSON.stringify({ ap: 'CJB', name: 'Api Person', phone: '9876500022', dob: '1999-01-01', joined: iso(Date.now()), basic: 14000, hra: 2000, allow: 0, agree: 1, langs: [], skills: [] }) }); assert.equal(made.status, 201, await made.text());
  const k = Object.values(app.S.keys).find(k => k.name === 'Payroll system'); assert.equal(JSON.stringify(k).includes(key), false); await m.act('key.off', { id: k.id }); assert.equal((await g('v1/attendance')).status, 401);
});
test('reports go out once at the chosen time, and say so when they cannot', async () => {
  const s = { id: 'TX', ap: 'CJB', report: 'attendance', every: 'daily', hour: '08:00', to: ['a@example.com'], on: true, last: 0 }, d = iso(Date.now()), now = at(d, '08:01'); assert.equal(slot(s, now), at(d, '08:00')); assert.equal(slot(s, at(d, '07:59')), at(addDays(d, -1), '08:00')); assert.equal(slot({ ...s, every: 'weekly' }, now) <= now, true); assert.equal(pieces(app.S, { ...s, every: 'weekly' }, now, now).length, 7); assert.equal(pieces(app.S, { ...s, every: 'monthly' }, now, now)[0].kind, 'muster');
  const got = [], S = { ...app.S, schedules: { TX: s } }, act = async (n, p) => { s.last = p.t; got.push(p); }, mail = { sendMail: async m => { got.push(m); } }; await sendDue({ S, mail, env: { SMTP_USER: 'x@example.com' }, act, now }); await sendDue({ S, mail, env: {}, act, now: now + 60000 }); assert.equal(got.length, 2); assert.equal(got[0].attachments[0].content.subarray(0, 4).toString(), '%PDF'); assert.equal(got[1].sent, true);
  s.last = 0; got.length = 0; await sendDue({ S, mail: null, env: {}, act, now }); assert.equal(got[0].sent, false); assert.match(got[0].why, /not connected/);
});
test('a backup is complete, notices tampering and can be put back', async () => {
  const m = await as('management'), b = await m('backups', { method: 'POST' }); assert.equal(b.status, 200, b.error); const file = join(dir, 'backups', b.name), r = await readBackup(file); assert.ok(r.records > 1000 && r.logs > 20, JSON.stringify(r));
  const t = gunzipSync(readFileSync(file)).toString(), bad = join(dir, 'bad.gz'); writeFileSync(bad, gzipSync(t.replace('Meena', 'Someone'))); await assert.rejects(readBackup(bad), /not complete|was changed/); writeFileSync(bad, gzipSync(t.split('\n').slice(0, -3).join('\n'))); await assert.rejects(readBackup(bad), /not complete/);
  await visitor().act('request.new', { ap: 'CJB', type: 'wheel', zone: 'desk', name: 'After Backup' }); const has = () => Object.values(app.S.requests).some(q => q.name === 'After Backup'); assert.equal(has(), true); await assert.rejects(restore({ env, dir, file: b.name, yes: true, say() {}, patience: 0 }), /in use/); await app.close();
  assert.equal(await restore({ env, dir, file: b.name, say() {}, patience: 0 }), false); assert.equal(await restore({ env, dir, file: b.name, yes: true, say() {}, patience: 0 }), true); assert.equal(list(join(dir, 'backups')).length, 2); app = await open(); assert.equal(has(), false); assert.ok(Object.values(app.S.requests).some(q => q.name === 'Meena')); assert.ok(readdirSync(join(dir, 'files')).length >= 2);
});
test('the first start makes one login, and the page has safe headings', async () => {
  const d2 = mkdtempSync(join(tmpdir(), 'mihy-')), said = [], a = await start({ env: { NODE_ENV: 'test' }, dir: d2, port: 0, say: (...x) => said.push(x.join(' ')), timers: false, patience: 0 }), v = visitor(() => `http://localhost:${a.port}/api/`), p = /Password: (\S+)/.exec(said.join('\n'))[1]; assert.equal((await v.login('admin', p)).status, 200); assert.equal((await v('state')).me.must, true); await a.tick();
  const r = await fetch(`http://localhost:${a.port}/`), t = await r.text(); assert.match(t, /<html lang="en" data-server/); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/); for (const x of ['/../package.json', '/%2e%2e/server/server.js', '/core/']) assert.equal((await fetch(`http://localhost:${a.port}${x}`)).status, 404, x); await a.close(); rmSync(d2, { recursive: true, force: true });
});
