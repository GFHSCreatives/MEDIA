// One set of calls for the screens. In the preview the records live in this browser; on the real server they come from its database.
import { sample } from '../core/sample.js';
import { run, Refusal } from '../core/actions.js';
import { scope, visible } from '../core/access.js';
import { docPdf, docView, slipsPdf } from '../core/reports.js';
import { iso, HOUR } from '../core/time.js';

const KEY = 'mihy-v2', server = 'server' in document.documentElement.dataset, SYSTEM = { id: 'system', role: 'system', name: 'System' }, subs = new Set();
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let FULL, over = {}, keys = [], made = 0, fresh = new Set();
export const store = { server, S: null, me: null, on: f => subs.add(f) };
const tell = (what, x) => subs.forEach(f => f(what, x));

function spot() { // Newly arrived alerts for this login
  const l = Object.values(store.S.notices).filter(n => !n.read?.[store.me.id] && !fresh.has(n.id)); l.forEach(n => fresh.add(n.id)); return l;
}
function refresh(quiet) { if (!server) store.S = scope(FULL, store.me); const l = spot(); tell('change'); if (!quiet) l.forEach(n => tell('notice', n)); }

/* ---------- preview ---------- */
function build() { const now = Date.now(); made = now; FULL = sample(now, over); for (const c in over) for (const id in over[c]) over[c][id] ? FULL[c][id] = over[c][id] : delete FULL[c][id]; }
const who = id => id && FULL.users[id] && !FULL.users[id].off ? { ...FULL.users[id], keys } : { id: 'guest', role: 'passenger', name: 'Passenger', keys };
function open(id) { store.me = who(id); fresh = new Set(); refresh(true); }
const keep = changes => { for (const [c, id, d] of changes) (over[c] ||= {})[id] = d; if (!write(KEY, { over, keys })) tell('full'); };
function tick() { if (iso(made) !== iso(Date.now()) || Date.now() - made > HOUR) { build(); refresh(true); } const { changes } = run(FULL, SYSTEM, 'system.tick', {}, {}); if (changes.length) refresh(); }
const dataUrl = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });

/* ---------- server ---------- */
async function call(path, o = {}) {
  let r; try { r = await fetch('api/' + path, { ...o, headers: { 'X-Mihy': '1', ...(o.json ? { 'Content-Type': 'application/json' } : {}), ...o.headers }, body: o.json ? JSON.stringify(o.json) : o.body }); } catch { throw new Refusal('There is no connection. Check your network and try again.'); }
  if (o.raw && r.ok) return r; const j = await r.json().catch(() => ({})); if (r.status === 401 && store.me?.role !== 'passenger' && path !== 'login') { await load(); throw new Refusal('Your session has ended. Sign in again.'); } if (!r.ok) throw new Refusal(j.error || 'The server could not do that. Try again in a minute.', j.field); return j;
}
const patch = l => { for (const [c, id, d] of l) d ? store.S[c][id] = d : delete store.S[c][id]; };
let live; function listen() { live?.close(); live = new EventSource('api/live'); live.onmessage = e => { const m = JSON.parse(e.data); if (m.reload) return load(); patch(m.changes); refresh(); }; let lost; live.onerror = () => { if (!lost) lost = setTimeout(() => tell('offline'), 8000); }; live.onopen = () => { if (lost) { clearTimeout(lost); lost = null; load(); } }; }
async function load() { const r = await call('state'); store.S = r.S; store.me = r.me; fresh = new Set(); listen(); refresh(true); }

Object.assign(store, server ? {
  start: load,
  async act(name, p = {}) { const r = await call('act', { method: 'POST', json: { name, p } }); patch(r.changes); refresh(true); if (r.result.key && store.me.role === 'passenger') listen(); return r.result; },
  async login(id, pass) { await call('login', { method: 'POST', json: { id, pass } }); await load(); }, async logout() { await call('logout', { method: 'POST' }); await load(); },
  async password(old, pass) { await call('password', { method: 'POST', json: { old, pass } }); },
  async upload(file, kind, emp, ap) { const r = await call(`files?${new URLSearchParams({ name: file.name || 'photo.jpg', kind, ...(emp ? { emp } : {}), ...(ap ? { ap } : {}) })}`, { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } }); store.S.files[r.id] = r; return r.id; },
  src: id => id && id !== 'sample' ? `api/files/${id}` : null,
  docSrc: d => `api/docs/${d.id}?inline=1`, async doc(id, save) { return (await call(`docs/${id}${save ? '?save=1' : ''}`, { raw: true })).blob(); }, view: id => call(`docs/${id}?view=1`),
  extra: (path, o) => call(path, o),
} : {
  async start() { const s = read(KEY, {}); over = s.over || {}; keys = s.keys || []; build(); open(read(KEY + '-me')); setInterval(tick, 20000); setTimeout(tick, 1500); addEventListener('storage', e => { if (e.key !== KEY || !e.newValue) return; const s = JSON.parse(e.newValue); over = s.over; keys = s.keys; build(); store.me = who(store.me.id); refresh(); }); },
  async act(name, p = {}) { const { result, changes } = run(FULL, store.me, name, p, { sees: visible }); if (result.key && store.me.role === 'passenger') { keys = [...keys, result.key]; store.me = { ...store.me, keys }; } keep(changes); refresh(true); return structuredClone(result); },
  async login(id) { if (!FULL.users[id]) throw new Refusal('There is no login with that ID.', 'id'); write(KEY + '-me', id); open(id); }, async logout() { write(KEY + '-me', null); open(); },
  async upload(file, kind, emp, ap) { if (file.size > 3e6) throw new Refusal('This preview takes files up to 3 MB. The real server takes up to 15 MB.', 'file'); const f = { id: 'f' + Math.random().toString(36).slice(2, 12), kind, name: file.name || 'photo.jpg', type: file.type, size: file.size, by: store.me.id, emp: emp || null, ap: store.me.ap || ap || null, t: Date.now(), data: await dataUrl(file) }; FULL.files[f.id] = f; keep([['files', f.id, f]]); store.S = scope(FULL, store.me); return f.id; },
  src: id => FULL.files[id]?.data || null, docSrc: d => FULL.files[d.file]?.data,
  async doc(id, save) { await store.act('doc.open', { id, save }); const d = FULL.docs[id]; return d.file ? (await fetch(FULL.files[d.file].data)).blob() : new Blob([docPdf(FULL, d)], { type: 'application/pdf' }); }, async view(id) { await store.act('doc.open', { id }); return docView(FULL, FULL.docs[id]); },
  reset() { try { localStorage.removeItem(KEY); } catch {} over = {}; keys = []; build(); open(store.me.id); },
});
export const payslip = p => slipsPdf(store.S, [p]);

/* ---------- saving a file on the device ---------- */
export async function saveFile(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type }); if (globalThis.claude?.use) { const d = await claude.use('downloads').catch(() => null); if (d) return d.save({ filename: name, data: blob }); }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
