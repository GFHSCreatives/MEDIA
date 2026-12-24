// The real server: logins, records, files, live updates, emails, backups and connections to other systems.
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync, createReadStream, statSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { openDb } from './db.js';
import { makeBackup, list, chainOf, NAME } from './backup.js';
import { mailer, sendDue } from './mail.js';
import { sample } from '../public/core/sample.js';
import { run, Refusal } from '../public/core/actions.js';
import { scope, visible, mySide } from '../public/core/access.js';
import { docPdf, docView } from '../public/core/reports.js';
import { COLLECTIONS, SETUP, ROLES } from '../public/core/reference.js';
import * as R from '../public/core/rules.js';
import { iso, addDays, monthOf, monthRange, isDate, DAY, HOUR, MIN } from '../public/core/time.js';

const HERE = dirname(fileURLToPath(import.meta.url)), PUB = join(HERE, '../public'), zip = promisify(gzip), hashPass = promisify(scrypt), sha = s => createHash('sha256').update(s).digest('hex'), code = n => randomBytes(n).toString('base64url');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const SYSTEM = { id: 'system', role: 'system', name: 'System' }, MAX_FILE = 15 * 1048576, MAX_JSON = 1048576, LOG_DAYS = 120;
class Stop extends Error { constructor(status, message, field) { super(message); this.status = status; this.field = field; } }

async function passHash(p) { const salt = randomBytes(16).toString('hex'); return `${salt}:${(await hashPass(p.normalize('NFKC'), salt, 64, { N: 32768, maxmem: 128 * 1048576 })).toString('hex')}`; }
async function passIs(p, h) { const [salt, k] = (h || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':'), g = await hashPass(String(p).normalize('NFKC'), salt, 64, { N: 32768, maxmem: 128 * 1048576 }); return timingSafeEqual(g, Buffer.from(k, 'hex')) && !!h; }
const easy = () => { const w = 'abcdefghjkmnpqrstuvwxyz23456789', b = randomBytes(12); return [...b].map((x, i) => w[x % 31] + (i % 4 === 3 && i < 11 ? '-' : '')).join(''); };
// What a file really is, from its first bytes, whatever its name says
function sniff(b, name) { const a = b.subarray(0, 12).toString('latin1'), e = extname(name).toLowerCase(); if (a.startsWith('\xff\xd8\xff')) return 'image/jpeg'; if (a.startsWith('\x89PNG')) return 'image/png'; if (a.startsWith('RIFF') && a.endsWith('WEBP')) return 'image/webp'; if (a.startsWith('%PDF')) return 'application/pdf'; if (a.startsWith('PK\x03\x04') && e === '.xlsx') return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'; if (e === '.csv' && !b.includes(0)) return 'text/csv'; return null; }

export async function start({ env = process.env, port = +(env.PORT || 3000), dir = env.DATA_DIR || join(HERE, '../data'), withSample = env.SAMPLE === '1', say = console.log, clock = () => Date.now(), patience, timers = true } = {}) {
  mkdirSync(join(dir, 'files'), { recursive: true }); const db = await openDb(env, dir, { patience, lost: e => { say('The database connection was lost. Stopping so the server can start again.', e?.message || ''); process.exit(1); } });
  const S = Object.fromEntries(COLLECTIONS.map(c => [c, {}])), auth = {}, sessions = new Map(), subs = {}, meta = {}, live = new Set(), tries = new Map(); let push, backing;

  /* ---------- records ---------- */
  for await (const [k, id, json] of db.read(clock() - LOG_DAYS * DAY)) { const d = JSON.parse(json); if (k === '_auth') auth[id] = d; else if (k === '_session') sessions.set(id, d); else if (k === '_push') subs[id] = d; else if (k === '_meta') meta[id] = d; else if (S[k]) S[k][id] = d; }
  if (!S.setup.main) {
    const ops = []; if (withSample) { Object.assign(S, sample(clock())); for (const l of Object.values(S.log).sort((a, b) => a.id < b.id ? -1 : 1)) { l.h = chainOf(meta.chain || '', l); meta.chain = l.h; } } else { S.setup.main = structuredClone(SETUP); S.setup.seq = { id: 'seq' }; S.users.admin = { id: 'admin', name: 'Administrator', role: 'management', ap: null, emp: null, off: false, since: iso(clock()) }; }
    for (const id in S.users) { const p = withSample ? env.SAMPLE_PASSWORD || (meta.sp ||= easy()) : env.ADMIN_PASSWORD || easy(); auth[id] = { hash: withSample && Object.values(auth)[0]?.hash || await passHash(p), must: !withSample && !env.ADMIN_PASSWORD }; if (!withSample) say(`\nFirst login\n  Login ID: ${id}\n  Password: ${env.ADMIN_PASSWORD ? 'the one in ADMIN_PASSWORD' : p}\nYou choose a new password when you first sign in.\n`); }
    if (withSample) { say(`\nSample data loaded. Every sample login (employee, supervisor, hr, management, client) uses the password: ${env.SAMPLE_PASSWORD ? 'the one in SAMPLE_PASSWORD' : meta.sp}\n`); delete meta.sp; }
    for (const c of COLLECTIONS) for (const id in S[c]) ops.push([c, id, S[c][id]]); for (const id in auth) ops.push(['_auth', id, auth[id]]); for (const k in meta) ops.push(['_meta', k, meta[k]]); await db.write(ops);
  }
  if (!meta.vapid) try { const w = (await import('web-push')).default; meta.vapid = w.generateVAPIDKeys(); await db.write([['_meta', 'vapid', meta.vapid]]); } catch { /* alerts to closed phones stay off */ }
  if (meta.vapid) try { push = (await import('web-push')).default; push.setVapidDetails(env.APP_URL?.startsWith('https') ? env.APP_URL : `mailto:${env.MAIL_FROM?.match(/[^<\s]+@[^>\s]+/)?.[0] || 'admin@localhost'}`, meta.vapid.publicKey, meta.vapid.privateKey); } catch { push = null; }
  const mail = await mailer(env);

  // Runs one action, saves it, then shows it to everyone who may see it
  async function act(u, name, p) {
    const { result, changes } = run(S, u, name, p, { now: clock(), sees: visible }), ops = [];
    for (const [c, id, d] of changes) { if (c === 'log' && d) { d.h = chainOf(meta.chain || '', d); meta.chain = d.h; ops.push(['_meta', 'chain', d.h]); } if (c === 'files' && !d) try { unlinkSync(join(dir, 'files', id)); } catch { /* already gone */ } ops.push([c, id, d]); }
    // If the save fails, memory and database no longer agree. Stopping is safer: the server starts again from what was saved.
    if (ops.length) try { await db.write(ops); } catch (e) { say('A change could not be saved. Stopping.', e.message); if (env.NODE_ENV !== 'test') process.exit(1); throw new Stop(500, 'The change could not be saved. Try again in a minute.'); }
    spread(changes); return { result, changes };
  }
  const related = l => { const out = [...l]; for (const [c, , d] of l) if (c === 'visits' && d) { if (S.vips[d.vip]) out.push(['vips', d.vip, S.vips[d.vip]]); for (const v of Object.values(S.visits)) if (v.vip === d.vip && v !== d) out.push(['visits', v.id, v]); } return out; };
  // A record that a login may no longer open is taken off its screen. Nobody is told about records they never had.
  const LEAVES_VIEW = { staff: ['requests', 'visits', 'vips'], supervisor: ['visits', 'vips', 'staff'], client: ['docs', 'staff', 'schedules'], hr: ['cases'], management: [] };
  const fit = (u, l) => l.filter(([c]) => S[c]).map(([c, id, d]) => [c, id, d ? visible(u, c, d, S) : null, !d]).filter(([c, , v, gone]) => v || u.role !== 'passenger' && (gone ? c !== 'files' : LEAVES_VIEW[u.role].includes(c))).map(x => x.slice(0, 3));
  function spread(changes) {
    if (!changes.length) return; const l = related(changes);
    for (const [c, id, d] of changes) if (c === 'users') { if (!d || d.off) end(id); for (const x of live) if (x.id === id) x.send({ reload: true }); }
    for (const x of live) { const u = x.user(); if (!u) { x.close(); continue; } const f = fit(u, l); if (f.length) x.send({ changes: f }); }
    if (push) for (const [c, , n] of changes) if (c === 'notices' && n) for (const id in subs) { const s = subs[id], u = person(s.user); if (u && u.id !== n.by && visible(u, 'notices', n, S)) push.sendNotification(s.sub, JSON.stringify({ text: n.text, tag: n.id }), { TTL: 3600, urgency: n.tone ? 'high' : 'normal' }).catch(e => { if ([404, 410].includes(e.statusCode)) { delete subs[id]; db.write([['_push', id, null]]); } }); }
  }
  const person = id => { const u = S.users[id]; return u && !u.off ? u : null; };
  function end(user, except) { const ops = []; for (const [h, s] of sessions) if (s.user === user && h !== except) { sessions.delete(h); ops.push(['_session', h, null]); } if (ops.length) db.write(ops); }
  // Older records stay in the database. A screen gets what it can use.
  function forScreen(u) { const n = clock(), d = iso(n), cut = (c, k) => Object.fromEntries(Object.entries(S[c]).filter(([, x]) => k(x))), a = addDays(d, -190); return { S: scope({ ...S, attendance: cut('attendance', x => x.date >= a), roster: cut('roster', x => (x.d || x.date || d) >= a), requests: cut('requests', q => q.t.new > n - 40 * DAY), notices: cut('notices', x => x.t > n - 14 * DAY), log: cut('log', x => x.t > n - 45 * DAY), files: cut('files', x => x.t > n - 100 * DAY || !['selfie', 'grooming'].includes(x.kind)), outbox: cut('outbox', x => x.t > n - 60 * DAY), flights: cut('flights', x => x.date >= addDays(d, -1)) }, u), me: { ...mySide(u, n), must: !!auth[u.id]?.must } }; }

  /* ---------- requests ---------- */
  const https = q => env.TRUST_PROXY === '1' ? q.headers['x-forwarded-proto']?.split(',')[0].trim() === 'https' : !!q.socket.encrypted, ip = q => env.TRUST_PROXY === '1' && q.headers['x-forwarded-for']?.split(',').at(-1).trim() || q.socket.remoteAddress;
  const cookies = q => Object.fromEntries((q.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; })), setCookie = (q, r, n, v, age) => r.appendHeader('Set-Cookie', `${n}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${https(q) ? '; Secure' : ''}`);
  const LAST = { staff: 14 * DAY, supervisor: 14 * DAY }, idle = u => LAST[u.role] || 12 * HOUR;
  function whois(q) {
    const c = cookies(q), h = c.mihy && sha(c.mihy), s = h && sessions.get(h), u = s && person(s.user), n = clock(); if (u && n - s.seen < idle(u) && n - s.made < 60 * DAY) { if (n - s.seen > 10 * MIN) { s.seen = n; db.write([['_session', h, s]]); } return { ...u, h }; }
    if (s) { sessions.delete(h); db.write([['_session', h, null]]); } return { id: 'guest', role: 'passenger', name: 'Passenger', keys: (c.mihyp || '').split('.').filter(k => /^[a-z0-9]{12}$/i.test(k)).slice(-12) };
  }
  // Counts recent tries. True once there are too many.
  const often = (k, max, span) => { const n = clock(), l = (tries.get(k) || []).filter(t => n - t < span); l.push(n); tries.set(k, l); return l.length > max; };
  const body = (q, max) => new Promise((ok, no) => { if (+q.headers['content-length'] > max) { q.resume(); return no(new Stop(413, 'That file is too large. The limit is 15 MB.')); } const l = []; let n = 0; q.on('data', b => { n += b.length; if (n > max) { q.pause(); no(new Stop(413, 'That file is too large. The limit is 15 MB.')); } else l.push(b); }); q.on('end', () => ok(Buffer.concat(l))); q.on('error', no); });
  const json = async q => { try { return JSON.parse((await body(q, MAX_JSON)).toString() || '{}'); } catch (e) { if (e instanceof Stop) throw e; throw new Stop(400, 'We could not read that request.'); } };
  async function reply(q, r, d, status = 200) { let b = Buffer.from(JSON.stringify(d)); const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }; if (b.length > 1400 && /gzip/.test(q.headers['accept-encoding'] || '')) { b = await zip(b); h['Content-Encoding'] = 'gzip'; } r.writeHead(status, { ...h, 'Content-Length': b.length }); r.end(b); }
  const nameOf = n => `filename="${n.replace(/[^\w. -]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(n).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`;
  function sendFile(r, id, f, save) { const p = join(dir, 'files', id); if (!existsSync(p)) throw new Stop(404, 'That file is no longer here.'); const show = !save && /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type); r.writeHead(200, { 'Content-Type': f.type, 'Content-Length': statSync(p).size, 'Content-Disposition': `${show ? 'inline' : 'attachment'}; ${nameOf(f.name)}`, 'Cache-Control': 'private, max-age=3600' }); createReadStream(p).pipe(r); }
  const only = (u, ...roles) => { if (!roles.includes(u.role)) throw new Stop(u.role === 'passenger' ? 401 : 403, u.role === 'passenger' ? 'Your session has ended. Sign in again.' : 'Your login does not allow this.'); };

  const API = {
    'GET health': async (q, r) => reply(q, r, { ok: true, time: new Date(clock()).toISOString() }),
    'GET state': async (q, r, u) => reply(q, r, forScreen(u)),
    'POST act': async (q, r, u) => {
      const { name, p } = await json(q); if (String(name).startsWith('system') || name === 'flight.put') throw new Stop(403, 'Your login does not allow this.'); if (auth[u.id]?.must) throw new Stop(403, 'Choose a new password first.');
      if (u.role === 'passenger') { if (/\.(new|open)$/.test(name) && often(`new ${ip(q)}`, 150, HOUR)) throw new Stop(429, 'Too many requests came from this network. Please speak to our staff at the help desk.'); if (often(`act ${ip(q)}`, 1500, HOUR)) throw new Stop(429, 'Please wait a few minutes and try again.'); }
      const { result, changes } = await act(u, name, p && typeof p === 'object' ? p : {}); if (result.key && u.role === 'passenger') { u.keys = [...u.keys, result.key].slice(-12); setCookie(q, r, 'mihyp', u.keys.join('.'), 30 * 86400); }
      return reply(q, r, { result, changes: fit(u, related(changes)) });
    },
    'GET live': async (q, r, u) => {
      if (live.size > 3000) throw new Stop(503, 'Too many screens are open.'); r.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' }); r.write('retry: 4000\n\n');
      const x = { id: u.id, user: () => u.role === 'passenger' ? u : sessions.has(u.h) ? person(u.id) : null, send: m => r.write(`data: ${JSON.stringify(m)}\n\n`), close: () => { r.write('data: {"reload":true}\n\n'); r.end(); live.delete(x); }, beat: () => r.write(': here\n\n') }; live.add(x); q.on('close', () => live.delete(x));
    },
    'POST login': async (q, r) => {
      const { id, pass } = await json(q), n = String(id || '').trim().toLowerCase().slice(0, 40); if (often(`login ${n} ${ip(q)}`, 8, 15 * MIN) || often(`login ${n}`, 40, HOUR) || often(`login from ${ip(q)}`, 60, 15 * MIN)) throw new Stop(429, 'Too many tries. Wait 15 minutes, or ask your manager for a new password.');
      const ok = await passIs(pass || '', auth[n]?.hash), u = person(n); if (!ok || !u) throw new Stop(400, 'The login ID or password does not match. Check both and try again.', 'pass'); tries.delete(`login ${n} ${ip(q)}`); tries.delete(`login ${n}`);
      const t = code(32), h = sha(t), s = { user: n, made: clock(), seen: clock() }; sessions.set(h, s); await db.write([['_session', h, s]]); setCookie(q, r, 'mihy', t, 60 * 86400); await act(SYSTEM, 'system.note', { what: 'Signed in', who: u.name, ref: n }); return reply(q, r, { ok: true });
    },
    'POST logout': async (q, r, u) => { if (u.h) { sessions.delete(u.h); await db.write([['_session', u.h, null]]); } setCookie(q, r, 'mihy', '', 0); return reply(q, r, { ok: true }); },
    'POST password': async (q, r, u) => { only(u, ...Object.keys(ROLES)); const { old, pass } = await json(q); if (often(`pass ${u.id}`, 10, 15 * MIN)) throw new Stop(429, 'Too many tries. Wait 15 minutes.'); if (!await passIs(old || '', auth[u.id]?.hash)) throw new Stop(400, 'That is not your current password.', 'old'); const v = String(pass || ''); if (v.length < 10) throw new Stop(400, 'Use 10 characters or more.', 'pass'); if (v.length > 200 || v === old || v.toLowerCase().includes(u.id)) throw new Stop(400, 'Choose a different password that does not contain your login ID.', 'pass'); auth[u.id] = { hash: await passHash(v) }; await db.write([['_auth', u.id, auth[u.id]]]); end(u.id, u.h); await act(SYSTEM, 'system.note', { what: 'Changed their password', who: u.name, ref: u.id }); return reply(q, r, { ok: true }); },
    'POST newpass': async (q, r, u) => { only(u, 'management'); const { id } = await json(q), w = S.users[id]; if (!w) throw new Stop(404, 'There is no login with that ID.'); const p = easy(); auth[id] = { hash: await passHash(p), must: true }; await db.write([['_auth', id, auth[id]]]); if (id !== u.id) end(id); await act(SYSTEM, 'system.note', { what: `Made a new password for ${w.name}`, who: u.name, ref: id }); return reply(q, r, { pass: p }); },
    'POST files': async (q, r, u, _, url) => {
      only(u, ...Object.keys(ROLES)); const g = k => url.searchParams.get(k) || '', kind = g('kind'), hr = ['hr', 'management'].includes(u.role), emp = g('emp') || null; if (!['selfie', 'grooming', 'incident', 'statutory', 'document'].includes(kind) || kind === 'statutory' && !hr) throw new Stop(403, 'Your login does not allow this.'); if (emp && !hr && emp !== u.emp || kind === 'document' && !emp) throw new Stop(403, 'You can only add your own documents.'); if (often(`file ${u.id}`, 200, HOUR)) throw new Stop(429, 'Too many files in one hour. Try again later.');
      const b = await body(q, MAX_FILE), name = (g('name') || 'file').replace(/[\\/\0-\x1f]/g, '_').slice(-120), type = sniff(b, name); if (!type) throw new Stop(400, 'Use a photo, a PDF, or an Excel or CSV file.', 'file'); const id = `f${code(15)}`, f = { id, kind, name, type, size: b.length, by: u.id, emp, ap: u.ap || (S.airports[g('ap')] ? g('ap') : null), t: clock(), sha: sha(b) }; writeFileSync(join(dir, 'files', id), b, { flag: 'wx' }); S.files[id] = f; await db.write([['files', id, f]]); return reply(q, r, f);
    },
    'GET files/:id': async (q, r, u, [id]) => { const f = S.files[id]; if (!f || !visible(u, 'files', f, S)) throw new Stop(404, 'That file is not here.'); sendFile(r, id, f); },
    'GET docs/:id': async (q, r, u, [id], url) => {
      const d = S.docs[id], g = k => url.searchParams.has(k); if (!d || !visible(u, 'docs', d, S)) throw new Stop(404, 'That paper is not here.'); const f = d.file && S.files[d.file];
      if (g('inline')) { if (!f) throw new Stop(404, 'That paper has no file.'); return sendFile(r, d.file, f); } await act(u, 'doc.open', { id, save: g('save') });
      if (g('view')) return reply(q, r, docView(S, d, clock())); if (f) return sendFile(r, d.file, f, true); const b = Buffer.from(docPdf(S, d, clock())); r.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Length': b.length, 'Content-Disposition': `attachment; ${nameOf(d.title + '.pdf')}`, 'Cache-Control': 'no-store' }); r.end(b);
    },
    'GET push': async (q, r, u) => { only(u, ...Object.keys(ROLES)); return reply(q, r, { key: push ? meta.vapid.publicKey : null }); },
    'POST push': async (q, r, u) => { only(u, ...Object.keys(ROLES)); const sub = await json(q); let to; try { to = new URL(sub.endpoint); } catch { /* checked below */ } if (to?.protocol !== 'https:' || /^(\d|\[|localhost)/.test(to.hostname) || !sub.keys?.p256dh || !sub.keys?.auth) throw new Stop(400, 'This device did not send a usable address.'); const id = sha(sub.endpoint).slice(0, 40); subs[id] = { user: u.id, sub: { endpoint: sub.endpoint, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } } }; await db.write([['_push', id, subs[id]]]); return reply(q, r, { ok: true }); },
    'POST keys': async (q, r, u) => { only(u, 'management'); const p = await json(q), name = String(p.name || '').trim(), scopes = [p.scopes].flat().filter(s => ['attendance', 'payroll', 'staff', 'flights', 'backup'].includes(s)); if (!name) throw new Stop(400, 'Name this connection.', 'name'); if (!scopes.length) throw new Stop(400, 'Choose at least one thing it can use.', 'scopes'); const key = `mihy_${code(30)}`; await act(SYSTEM, 'system.key', { name, scopes, hash: sha(key), hint: `Ends in ${key.slice(-4)}`, by: u.name }); return reply(q, r, { key }); },
    'GET backups': async (q, r, u) => { only(u, 'management'); return reply(q, r, list(join(dir, 'backups'))); },
    'POST backups': async (q, r, u) => { only(u, 'management'); if (often('backup', 6, HOUR)) throw new Stop(429, 'Several copies were made in the last hour. Try again later.'); const b = await backup(); await act(SYSTEM, 'system.note', { what: 'Made a backup copy', who: u.name }); return reply(q, r, b); },
    'GET backups/:id': async (q, r, u, [n]) => { only(u, 'management'); await act(SYSTEM, 'system.note', { what: `Downloaded the backup ${n}`, who: u.name }); sendBackup(r, n); },
    /* ---------- other systems ---------- */
    'GET v1/attendance': async (q, r, k, _, url) => { const { m, aps } = asked(url), n = clock(); return reply(q, r, { month: m, people: aps.flatMap(a => R.all(S, 'staff').filter(s => s.ap === a && s.status !== 'joining').map(s => ({ id: s.id, name: s.name, airport: a, ...R.monthTally(S, s, m, n), days: monthRange(m).map(d => { const x = S.attendance[`${s.id}|${d}`]; return { date: d, code: R.muster(S, s, d, n), in: x?.in ? new Date(x.in.t).toISOString() : null, out: x?.out ? new Date(x.out.t).toISOString() : null }; }) }))) }); },
    'GET v1/payroll': async (q, r, k, _, url) => { const { m, aps } = asked(url); return reply(q, r, { month: m, status: S.payruns[m]?.status || 'not calculated', payslips: Object.values(S.payslips).filter(p => p.m === m && aps.includes(p.ap)) }); },
    'GET v1/staff': async (q, r, k, _, url) => { const { aps } = asked(url); return reply(q, r, { people: R.all(S, 'staff').filter(s => aps.includes(s.ap)).map(({ id, name, ap, job, phone, email, joined, left, status, uan, esi, pfno, pay }) => ({ id, name, ap, job, phone, email, joined, left, status, uan, esi, pfno, pay })) }); },
    'POST v1/staff': async (q, r, k) => { const p = await json(q); return reply(q, r, (await act({ id: k.id, role: 'hr', name: k.name }, p.id ? 'staff.save' : 'staff.new', p)).result, p.id ? 200 : 201); },
    'POST v1/flights': async (q, r, k) => { const p = await json(q), l = [p.flights || p].flat(); if (l.length > 500) throw new Stop(400, 'Send 500 flights or fewer at a time.'); for (const f of l) await act(SYSTEM, 'flight.put', f); return reply(q, r, { saved: l.length }); },
    'GET v1/backup': async (q, r) => { const b = list(join(dir, 'backups'))[0]; if (!b) throw new Stop(404, 'There is no backup yet.'); sendBackup(r, b.name); },
    'GET v1/files': async (q, r, k, _, url) => { const since = +url.searchParams.get('since') || 0; return reply(q, r, { files: Object.values(S.files).filter(f => f.t > since).sort((a, b) => a.t - b.t).slice(0, 1000).map(f => ({ id: f.id, name: f.name, type: f.type, size: f.size, sha: f.sha, t: f.t })) }); },
    'GET v1/files/:id': async (q, r, k, [id]) => { const f = S.files[id]; if (!f) throw new Stop(404, 'That file is not here.'); sendFile(r, id, f, true); },
  };
  const NEEDS = { attendance: 'attendance', payroll: 'payroll', staff: 'staff', flights: 'flights', backup: 'backup', files: 'backup' };
  const asked = url => { const m = url.searchParams.get('month') || monthOf(iso(clock())), a = url.searchParams.get('airport'); if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new Stop(400, 'Send month as YYYY-MM.'); if (a && !S.airports[a]) throw new Stop(400, 'We do not know that airport code.'); return { m, aps: a ? [a] : Object.keys(S.airports) }; };
  function sendBackup(r, n) { const p = join(dir, 'backups', n); if (!NAME.test(n) || !existsSync(p)) throw new Stop(404, 'That copy is not here.'); r.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Length': statSync(p).size, 'Content-Disposition': `attachment; ${nameOf(n)}`, 'Cache-Control': 'no-store' }); createReadStream(p).pipe(r); }
  function machine(q, part) { const t = /^Bearer (mihy_[\w-]{40})$/.exec(q.headers.authorization || '')?.[1], h = t && sha(t), k = h && Object.values(S.keys).find(k => k.hash === h && !k.off); if (!k) { if (often(`key ${ip(q)}`, 30, 15 * MIN)) throw new Stop(429, 'Too many tries. Wait 15 minutes.'); throw new Stop(401, 'Send a valid key: Authorization: Bearer mihy_…'); } if (!k.scopes.includes(NEEDS[part])) throw new Stop(403, 'This key may not use that.'); if (often(`use ${k.id}`, 240, MIN)) throw new Stop(429, 'Too many calls in one minute.'); if (clock() - (k.used || 0) > HOUR) { k.used = clock(); db.write([['keys', k.id, k]]); } return k; }

  const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'", page = readFileSync(join(PUB, 'index.html'), 'utf8').replace('<html lang="en"', '<html lang="en" data-server'), tags = new Map();
  async function files(q, r, path) {
    if (path === '/' || path === '/index.html') { r.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' }); return r.end(page); } const p = normalize(join(PUB, path)); if (!p.startsWith(PUB) || !TYPES[extname(p)] || !existsSync(p)) throw new Stop(404, 'That page does not exist.');
    let c = tags.get(p); const m = statSync(p).mtimeMs; if (!c || c.m !== m) { const b = readFileSync(p); c = { m, b, tag: `"${sha(b).slice(0, 20)}"`, z: /text|manifest/.test(TYPES[extname(p)]) ? await zip(b) : null }; tags.set(p, c); }
    const h = { 'Content-Type': TYPES[extname(p)], 'Cache-Control': 'no-cache', ETag: c.tag, Vary: 'Accept-Encoding' }; if (q.headers['if-none-match'] === c.tag) { r.writeHead(304, h); return r.end(); } if (c.z && /gzip/.test(q.headers['accept-encoding'] || '')) { r.writeHead(200, { ...h, 'Content-Encoding': 'gzip' }); return r.end(c.z); } r.writeHead(200, h); r.end(c.b);
  }
  const server = http.createServer(async (q, r) => {
    r.setHeader('X-Content-Type-Options', 'nosniff'); r.setHeader('Referrer-Policy', 'same-origin'); r.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()'); r.setHeader('Content-Security-Policy', CSP); if (https(q)) r.setHeader('Strict-Transport-Security', 'max-age=31536000');
    try {
      const url = new URL(q.url, 'http://x'), path = decodeURIComponent(url.pathname); if (!path.startsWith('/api/')) { if (!['GET', 'HEAD'].includes(q.method)) throw new Stop(405, 'That is not allowed.'); return await files(q, r, path); }
      const parts = path.slice(5).split('/'), v1 = parts[0] === 'v1', key = `${q.method} ${parts.join('/')}`; let f = Object.hasOwn(API, key) && !key.includes(':') ? API[key] : null, args = []; if (!f && parts.length > 1) { f = API[`${q.method} ${parts.slice(0, -1).join('/')}/:id`]; args = [parts.at(-1)]; } if (!f) throw new Stop(404, 'That address does not exist.');
      if (v1) return await f(q, r, machine(q, parts[1]), args, url);
      // Only our own pages can send this heading, so another website cannot act for someone who is signed in
      if (q.method !== 'GET' && (q.headers['x-mihy'] !== '1' || q.headers.origin && new URL(q.headers.origin).host !== (env.TRUST_PROXY === '1' && q.headers['x-forwarded-host'] || q.headers.host))) throw new Stop(403, 'This request did not come from the platform.');
      await f(q, r, whois(q), args, url);
    } catch (e) {
      const known = e instanceof Stop || e instanceof Refusal || e instanceof URIError; if (!known) say('Error', q.method, q.url?.split('?')[0], e.stack || e); if (r.headersSent) return r.end(); const status = e.status || (known ? 400 : 500); r.setHeader('Connection', status === 413 ? 'close' : 'keep-alive'); reply(q, r, { error: known ? e.message : 'Something went wrong on the server. Try again in a minute.', field: e.field }, status);
    }
  });

  /* ---------- by the clock ---------- */
  const backup = () => backing ||= makeBackup(db, dir, Object.keys(S.files), clock()).finally(() => { backing = null; });
  async function tick() {
    const n = clock(); await act(SYSTEM, 'system.tick', {}); await sendDue({ S, mail, env, now: n, act: (name, p) => act(SYSTEM, name, p) }); const d = iso(n);
    if (meta.backup !== d && new Date(n + 5.5 * HOUR).getUTCHours() >= 2) { const b = await backup(); meta.backup = d; await db.write([['_meta', 'backup', d]]); say(`Backup made: ${b.name}, ${b.records} records`); const old = n - LOG_DAYS * DAY; for (const id in S.log) if (S.log[id].t < old) delete S.log[id]; const gone = []; for (const id in S.notices) if (S.notices[id].t < n - 45 * DAY) { delete S.notices[id]; gone.push(['notices', id, null]); } for (const [h, s] of sessions) if (n - s.seen > 15 * DAY) { sessions.delete(h); gone.push(['_session', h, null]); } if (gone.length) await db.write(gone); }
    for (const [k, l] of tries) if (n - l.at(-1) > HOUR) tries.delete(k);
  }
  let busy; const beat = timers && setInterval(() => { for (const x of live) x.beat(); }, 25000), turn = () => { if (busy) return; busy = tick().catch(e => say('The minute check failed:', e.stack || e)).finally(() => { busy = null; }); }, minute = timers && setInterval(turn, 60000); if (timers) turn();
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, ok); }); say(`May I Help You is running on port ${server.address().port} with ${db.name}. Mail is ${mail ? 'connected' : 'not connected'}.`);
  return { port: server.address().port, S, auth, act, tick, backup, dir, async close() { clearInterval(beat); clearInterval(minute); await busy; await backing; for (const x of live) x.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); await db.close(); } };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const app = await start({ withSample: process.argv.includes('--sample') || process.env.SAMPLE === '1' }).catch(e => { console.error(e.message); process.exit(1); });
  for (const s of ['SIGTERM', 'SIGINT']) process.once(s, () => app.close().then(() => process.exit(0)));
}
