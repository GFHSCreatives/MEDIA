// Who can see what. Every screen and every server answer goes through visible(), so a login never receives a record it may not open.
import { COLLECTIONS } from './reference.js';
import { iso } from './time.js';

const pick = (o, k) => { const r = {}; for (const x of k) if (x in o) r[x] = o[x]; return r; };
const PUBLIC_STAFF = ['id', 'ap', 'name', 'job', 'langs', 'skills', 'shift', 'off', 'zone', 'status', 'joined', 'left', 'photo'];
const status = k => k && Object.fromEntries(Object.entries(k).map(([a, b]) => [a, { s: b.s, t: b.t }]));
const mine = (u, d) => u.emp && d.emp === u.emp;
const LOG = { client: ['request', 'attendance', 'sheet', 'roster', 'case', 'incident', 'doc', 'lost'], supervisor: ['request', 'attendance', 'sheet', 'roster', 'groom', 'leave', 'visit', 'vip', 'case', 'incident', 'doc', 'lost', 'query', 'alert', 'staff'], hr: ['staff', 'kyc', 'pay', 'leave', 'attendance', 'doc', 'roster'] };
export const client = d => ({ ...pick(d, ['id', 'ap', 'title', 'type', 'sev', 'zone', 't', 'status', 'level', 'closed', 'summary', 'actions', 'authority', 'filed', 'steps']), actions: (d.actions || []).map(a => pick(a, ['id', 'kind', 'text', 'due', 'done'])) });

const RULES = {
  airports: (u, d) => u.role === 'passenger' ? (d.status === 'live' ? pick(d, ['id', 'name', 'state', 'status']) : null) : d,
  setup: (u, d) => d.id === 'main' ? (u.role === 'passenger' ? pick(d, ['id', 'company', 'reach', 'escalation', 'levels', 'sample']) : ['management', 'hr'].includes(u.role) ? d : { ...d, payroll: undefined }) : d.id === `board-${u.id}` ? d : null,
  users: (u, d) => u.role === 'management' ? { ...d, pass: undefined } : d.id === u.id ? { ...d, pass: undefined } : null,
  staff: (u, d) => ['management', 'hr'].includes(u.role) || d.id === u.emp ? d : d.ap !== u.ap || d.status !== 'active' && u.role === 'client' ? null
    : u.role === 'supervisor' ? { ...pick(d, [...PUBLIC_STAFF, 'phone', 'pass', 'train']), kyc: status(d.kyc) } : u.role === 'client' ? { ...pick(d, [...PUBLIC_STAFF, 'pass', 'train']), kyc: status(d.kyc) } : u.role === 'staff' ? pick(d, PUBLIC_STAFF) : null,
  roster: (u, d) => u.role === 'staff' && d.emp !== u.emp ? { ...d, kind: undefined, why: undefined } : d,
  attendance: (u, d) => u.role === 'staff' ? (mine(u, d) ? d : null) : d,
  sheets: (u, d) => u.role === 'staff' || u.role === 'client' && d.status === 'open' ? null : d,
  leaves: (u, d) => u.role === 'staff' ? (mine(u, d) ? d : null) : u.role === 'client' ? null : d,
  requests: (u, d) => u.role === 'passenger' ? (u.keys?.includes(d.key) ? d : null) : u.role === 'hr' ? null : u.role === 'staff' ? (d.staff === u.emp ? { ...d, pin: undefined, key: undefined } : d.status === 'new' ? { ...d, pin: undefined, key: undefined } : null) : { ...d, key: undefined, pin: u.role === 'client' ? undefined : d.pin, ...(u.role === 'client' ? { name: 'Passenger', note: '' } : {}) },
  visits: (u, d) => u.role === 'staff' ? (d.staff === u.emp ? d : null) : ['supervisor', 'management'].includes(u.role) ? d : null,
  vips: (u, d, S) => ['supervisor', 'management'].includes(u.role) ? d : u.role === 'staff' && Object.values(S.visits).some(v => v.vip === d.id && v.staff === u.emp && v.status !== 'done') ? d : null,
  cases: (u, d) => u.role === 'passenger' ? (u.keys?.includes(d.key) ? { ...d, notes: undefined } : null) : u.role === 'staff' ? (d.emp === u.emp && d.kind === 'appreciation' ? pick(d, ['id', 'ap', 'kind', 'text', 't', 'emp', 'status']) : null) : u.role === 'client' ? { ...d, notes: undefined, key: undefined, contact: d.by === u.id ? d.contact : undefined } : u.role === 'hr' ? (d.kind === 'appreciation' ? d : null) : { ...d, key: undefined },
  incidents: (u, d) => u.role === 'staff' ? (d.by === u.emp ? d : null) : u.role === 'client' ? client(d) : u.role === 'passenger' || u.role === 'hr' && d.type !== 'Staff injury' ? null : d,
  docs: (u, d) => u.role === 'passenger' ? null : d.emp ? (mine(u, d) || ['hr', 'management'].includes(u.role) ? d : null) : u.role === 'staff' ? null : u.role === 'client' ? (d.access === 'none' ? null : { ...d, versions: undefined }) : u.role === 'supervisor' && ['slip', 'wage'].includes(d.type) ? null : d,
  files: (u, d) => u.role === 'passenger' ? null : ['hr', 'management'].includes(u.role) || d.by === u.id || d.emp && d.emp === u.emp ? d : ['selfie', 'grooming', 'incident'].includes(d.kind) && u.role !== 'staff' && d.ap === u.ap ? d : null,
  payruns: (u, d) => ['hr', 'management'].includes(u.role) ? d : null,
  payslips: (u, d) => ['hr', 'management'].includes(u.role) || mine(u, d) && d.published ? d : null,
  lost: (u, d) => u.role === 'passenger' ? (u.keys?.includes(d.key) ? d : null) : u.role === 'hr' ? null : { ...d, key: undefined, contact: u.role === 'client' ? undefined : d.contact },
  notices: (u, d) => d.emp ? (mine(u, d) ? d : null) : d.role === u.role || d.role === 'supervisor' && u.role === 'management' && d.tone === 'bad' ? d : null,
  schedules: (u, d) => u.role === 'management' || u.role === 'client' && d.on ? d : null,
  outbox: u => u.role === 'management', flights: () => true, tally: u => u.role !== 'passenger', daily: u => u.role !== 'passenger' && u.role !== 'staff',
  keys: (u, d) => u.role === 'management' ? { ...d, hash: undefined } : null,
  log: (u, d) => u.role === 'management' ? d : LOG[u.role]?.includes(d.area) ? d : null,
};
const EVERYWHERE = ['management', 'hr', 'passenger'];
// Someone without a login can only ever be sent these
const OPEN = ['airports', 'setup', 'requests', 'cases', 'lost', 'flights'];

export function visible(u, coll, d, S) {
  if (!d || u.role === 'passenger' && !OPEN.includes(coll)) return null;
  // A supervisor also sees past visits at other airports, for guests who are coming to theirs
  const before = coll === 'visits' && u.role === 'supervisor' && d.status === 'done' && Object.values(S.visits).some(v => v.vip === d.vip && v.ap === u.ap);
  if (d.ap && !EVERYWHERE.includes(u.role) && d.ap !== u.ap && !before) return null;
  const v = RULES[coll](u, d, S);
  return v === true ? d : v || null;
}
export function scope(S, u) {
  const out = {};
  for (const c of COLLECTIONS) { const o = out[c] = {}; for (const k in S[c]) { const v = visible(u, c, S[c][k], S); if (v) o[k] = v; } }
  return out;
}
export const mySide = (u, now) => ({ id: u.id, role: u.role, name: u.name, ap: u.ap || null, emp: u.emp || null, keys: u.keys, day: iso(now) });
