// Starts the app: menus for each login, alerts, and the frame around every page.
import { store } from './store.js';
import { V, A, F, SH, U, $, $$, setup, go, render, open, close, ask, say, act, calm, route, fail } from './engine.js';
import { h, T, ic, btn, av, head, seg, form, empty, left, inits, getLang, plural } from './kit.js';
import { logo, splash } from './art.js';
import { ROLES } from '../core/reference.js';
import * as R from '../core/rules.js';
import { when, iso } from '../core/time.js';
import './passenger.js';
import './staff.js';
import './ops.js';
import './care.js';
import './hr.js';
import './manage.js';

const S = () => store.S, me = () => store.me, inn = (l, k = 'ap') => l.filter(x => !U.ap || x[k] === U.ap);
// [page, name, icon, how many need attention]
const waiting = { requests: () => inn(R.all(S(), 'requests')).filter(q => q.status === 'new').length, grooming: () => inn(R.all(S(), 'attendance')).filter(a => a.groom?.status === 'waiting' && a.date >= iso(Date.now() - 864e5)).length, leave: () => inn(R.all(S(), 'leaves')).filter(l => l.status === 'waiting').length, feedback: () => inn(R.all(S(), 'cases')).filter(c => c.kind === 'complaint' && R.isOpen(c)).length, incidents: () => inn(R.all(S(), 'incidents')).filter(R.isOpen).length, sheets: () => R.all(S(), 'sheets').filter(s => s.status === (me().role === 'client' ? 'sent' : 'returned') && (me().role === 'client' || !U.ap || s.ap === U.ap)).length, joining: () => R.all(S(), 'staff').filter(s => s.status === 'joining').length };
const P = { today: ['today', 'Today', 'task'], myroster: ['myroster', 'My roster', 'cal'], myleave: ['myleave', 'My leave', 'home'], mypay: ['mypay', 'My pay', 'rupee'], myfile: ['myfile', 'My file', 'id'], queries: ['queries', 'Count questions', 'tally'],
  live: ['live', 'Live', 'map'], requests: ['requests', 'Requests', 'cols', waiting.requests], attendance: ['attendance', 'Attendance', 'clock', waiting.sheets], roster: ['roster', 'Roster', 'cal'], grooming: ['grooming', 'Grooming', 'shirt', waiting.grooming], leave: ['leave', 'Leave', 'home', waiting.leave], vip: ['vip', 'VIP guests', 'vip'], feedback: ['feedback', 'Feedback', 'msg', waiting.feedback], incidents: ['incidents', 'Incidents', 'warn', waiting.incidents], lost: ['lost', 'Lost items', 'find'], reports: ['reports', 'Reports', 'down'],
  people: ['people', 'People', 'team'], joining: ['joining', 'Joining', 'plus', waiting.joining], kyc: ['kyc', 'KYC checks', 'safe'], payroll: ['payroll', 'Salaries', 'rupee'], documents: ['documents', 'Statutory papers', 'file'], compliance: ['compliance', 'Compliance', 'ok'], overview: ['overview', 'All airports', 'plane'], insights: ['insights', 'Insights', 'chart'], setup: ['setup', 'Setup', 'gear'], log: ['log', 'Activity log', 'log'], dashboard: ['dashboard', 'Performance', 'chart'] };
const NAV = {
  staff: [['', ['today', 'myroster', 'myleave', 'mypay', 'myfile', 'queries']]],
  supervisor: [['Now', ['live', 'requests', 'attendance', 'grooming', 'vip']], ['Plan', ['roster', 'leave']], ['Quality', ['feedback', 'incidents', 'lost', 'compliance', 'reports']], ['Me', ['today', 'myroster', 'myleave', 'mypay', 'myfile']]],
  hr: [['People', ['people', 'joining', 'kyc', 'leave']], ['Pay and papers', ['payroll', 'documents', 'compliance']], ['Records', ['attendance', 'roster', 'reports', 'log']]],
  management: [['Every airport', ['overview', 'insights', 'compliance', 'reports']], ['One airport', ['live', 'requests', 'attendance', 'roster', 'grooming', 'vip', 'leave', 'feedback', 'incidents', 'lost']], ['People', ['people', 'joining', 'kyc', 'payroll', 'documents']], ['System', ['setup', 'log']]],
  client: [['', ['dashboard', 'attendance', 'roster', 'documents', 'compliance']], ['Quality', ['feedback', 'incidents', 'reports', 'log']]],
  passenger: [['', []]],
};
const TABS = { staff: ['today', 'myroster', 'myleave', 'mypay'], supervisor: ['live', 'attendance', 'grooming', 'vip'], hr: ['people', 'joining', 'payroll', 'documents'], management: ['overview', 'live', 'insights', 'compliance'], client: ['dashboard', 'attendance', 'documents', 'feedback'] };
// Pages opened from another page belong to it in the menu
const UNDER = { person: 'people', newperson: 'people', incident: 'incidents', get newincident() { return me().role === 'staff' ? 'today' : 'incidents'; }, timein: 'today', timeout: 'today', regroom: 'today' }, PUBLIC = ['home', 'help', 'track', 'say', 'missing', 'signin'];
const pages = () => NAV[me().role].flatMap(g => g[1]);
const allow = n => me().must ? n === 'newpass' : PUBLIC.includes(n) ? me().role === 'passenger' : pages().includes(UNDER[n] || n);
const home = () => me().must ? 'newpass' : ({ passenger: 'home', staff: 'today', supervisor: 'live', hr: 'people', management: 'overview', client: 'dashboard' })[me().role];
const count = f => { const n = f?.(); return n ? `<span class="cnt">${n}<span class="sr"> waiting</span></span>` : ''; };
const item = k => { const [r, t, i, f] = P[k]; return `<button data-a="go" data-v="${r}" ${(UNDER[route] || route) === r ? 'aria-current="page"' : ''}>${ic(i)}<span>${T(t)}</span>${count(f)}</button>`; };
const unread = () => R.all(S(), 'notices').filter(n => !n.read?.[me().id]).length;

function shell(body, r) {
  const u = me(), pub = u.role === 'passenger', lives = R.all(S(), 'airports'), many = ['management', 'hr'].includes(u.role), lang = `<select aria-label="Language" data-c="lang" id="lang">${[['en', 'English'], ['ta', 'தமிழ்'], ['hi', 'हिन्दी']].map(([k, n]) => `<option value="${k}" ${getLang() === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`, n = unread();
  const top = `<header class="top ${pub ? 'pub' : ''}"><button class="home" data-a="go" data-v="${home()}" aria-label="Go to the first page">${logo}</button>${many ? `<select aria-label="Airport" data-c="ap" id="ap"><option value="">All airports</option>${lives.filter(a => a.status === 'live').map(a => `<option value="${a.id}" ${U.ap === a.id ? 'selected' : ''}>${h(a.name)}</option>`).join('')}</select>` : pub && r !== 'signin' ? `<select aria-label="Airport" data-c="pap" id="pap">${lives.map(a => `<option value="${a.id}" ${U.pap === a.id ? 'selected' : ''}>${h(a.name)}</option>`).join('')}</select>` : ''}<div class="end">${pub || u.role === 'staff' ? lang : ''}${pub ? r === 'signin' ? btn(T('Back'), 'go', 'home', 'lg') : `<button class="lg si" data-a="go" data-v="signin">${ic('user')}<span class="tx">${T('Staff sign in')}</span></button>` : `<button class="rd" data-a="sheet" data-v="alerts" aria-label="Alerts, ${n} new">${ic('bell')}${n ? `<span class="n">${n > 99 ? '99+' : n}</span>` : ''}</button><button class="me" data-a="sheet" data-v="account" aria-label="Your account, ${h(u.name)}">${av(u.name)}<span>${h(u.name)}<span>${ROLES[u.role].n}</span></span></button>`}</div></header>`;
  const main = `<main id="main" tabindex="-1" data-r="${r}|${location.hash}" class="enter">${body}</main>`;
  if (pub) return `${top}<div class="shell pub">${main}</div><footer class="foot">${h(R.cfg(S()).company || '')}</footer>`;
  return `${top}<div class="shell"><div class="side"><nav aria-label="Main">${NAV[u.role].map(([g, l]) => `${g ? `<h2>${g}</h2>` : ''}${l.map(item).join('')}`).join('')}</nav></div>${main}</div><nav class="tabs" aria-label="Main">${TABS[u.role].map(item).join('')}<button data-a="sheet" data-v="menu" ${TABS[u.role].includes(UNDER[r] || r) ? '' : 'aria-current="page"'}>${ic('menu')}<span>${T('More')}</span></button></nav>`;
}

SH.menu = () => ({ t: T('All pages'), b: NAV[me().role].map(([g, l]) => `<section>${g ? `<h3 style="margin-bottom:8px">${g}</h3>` : ''}<div class="menu">${l.map(k => { const [r, t, i, f] = P[k]; return `<button data-a="go" data-v="${r}">${ic(i)}<span class="row sp nw">${T(t)}${count(f)}</span></button>`; }).join('')}</div></section>`).join('') });
SH.alerts = () => { const l = R.all(S(), 'notices').sort((a, b) => b.t - a.t).slice(0, 60), n = unread(); return { t: 'Alerts', p: n ? `${n} new` : 'You have read everything', b: `${n ? `<div class="row">${btn('Mark all as read', 'read')}</div>` : ''}${l.length ? `<div class="card list">${l.map(x => `<button class="li" data-a="notice" data-v="${x.id}"><span class="${x.tone === 'bad' ? 'bad' : x.tone === 'vip' ? 'acc' : 'dim'}">${ic(x.tone === 'bad' ? 'warn' : x.tone === 'vip' ? 'vip' : 'bell')}</span><span class="grow">${x.read?.[me().id] ? h(x.text) : `<b>${h(x.text)}</b>`}<br><span class="s dim">${when(x.t)}${x.ap && !me().ap ? `, ${h(S().airports[x.ap].name)}` : ''}${x.read?.[me().id] ? '' : ', new'}</span></span></button>`).join('')}</div>` : `<div class="card">${empty('No alerts yet', 'You will see shift changes, approvals and urgent messages here.')}</div>`}${'Notification' in globalThis && store.server && Notification.permission === 'default' ? btn(ic('bell') + 'Turn on alerts on this device', 'push') : ''}` }; };
SH.account = () => { const u = me(), th = document.documentElement.dataset.theme || ''; return { t: h(u.name), p: `${ROLES[u.role].n}${u.ap ? `, ${h(S().airports[u.ap].name)}` : ''}`, b: `<div><h3 style="margin-bottom:6px">Colours</h3>${seg('', th, [['', 'Match device'], ['light', 'Light'], ['dark', 'Dark']], 'theme')}</div>${u.role === 'staff' ? '' : `<div><h3 style="margin-bottom:6px">Language for staff and passenger pages</h3>${seg('', getLang(), [['en', 'English'], ['ta', 'தமிழ்'], ['hi', 'हिन्दी']], 'lang')}</div>`}${store.server ? `<details class="card"><summary>Change password</summary><div class="pad">${form('pass', f => f.text('old', 'Current password', { type: 'password', need: 'Enter your current password.', x: 'autocomplete="current-password"' }) + f.text('pass', 'New password', { type: 'password', need: 'Enter a new password.', tip: '10 characters or more', x: 'autocomplete="new-password"' }), 'Save new password')}</div></details>` : `<div class="row">${btn('Clear my changes', 'reset')}<span class="s dim grow">Puts the sample data back to how it started.</span></div>`}${btn(ic('out') + (store.server ? 'Sign out' : 'Switch to another login'), 'out', '', 'w')}` }; };
Object.assign(A, {
  ap: v => { U.ap = v || null; try { sessionStorage.setItem('mihy-ap', v); } catch {} render(); }, pap: v => { U.pap = v; try { localStorage.setItem('mihy-pap', v); } catch {} render(); },
  read: () => act('notice.read', {}, 'All alerts marked as read'), notice: async v => { const n = S().notices[v], to = n.link; close(); if (n.ap && !me().ap) U.ap = n.ap; if (n.emp) return go({ roster: 'myroster', leave: 'myleave', pay: 'mypay' }[to] || 'today'); if (to?.startsWith('vip-')) return open('visit', to.slice(4)); if (to) go(allow(to.split('-')[0]) ? to : home()); },
  theme: v => { v ? document.documentElement.dataset.theme = v : delete document.documentElement.dataset.theme; try { v ? localStorage.setItem('mihy-theme', v) : localStorage.removeItem('mihy-theme'); } catch {} render(); },
  out: async () => { close(); await store.logout(); U.ap = null; go('signin'); }, reset: () => ask('Clear your changes?', 'Everything you added or approved in this preview will be removed. The sample data will start again.', 'Clear my changes', () => { store.reset(); say('The sample data is back to the start'); }),
  push: async () => { const p = await Notification.requestPermission(); if (p === 'granted' && store.server) await subscribe().catch(() => {}); say(p === 'granted' ? 'Alerts are on for this device' : 'Your browser has blocked alerts. You can allow them in its settings.', p === 'granted' ? '' : 'bad'); render(); },
});
F.pass = async p => { await store.password(p.old, p.pass); if (me().must) { await store.start(); go(''); } close(); say('Your password is changed'); }; A.retry = () => location.reload();
V.newpass = () => `<div class="page narrow">${head('Choose your own password', 'You are using a password someone else has seen. Choose a new one to continue.')}<div class="card pad">${form('pass', f => f.text('old', 'Password you were given', { type: 'password', need: 'Enter the password you were given.', x: 'autocomplete="current-password"' }) + f.text('pass', 'New password', { type: 'password', need: 'Enter a new password.', tip: '10 characters or more', x: 'autocomplete="new-password"' }), 'Save and continue', { end: btn('Sign out', 'out') })}</div></div>`;
async function subscribe() { const reg = await navigator.serviceWorker?.ready, { key } = await store.extra('push'); if (!reg || !key) return; const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); await store.extra('push', { method: 'POST', json: sub }); }

store.on((what, x) => {
  if (what === 'change') { if (route && !allow(route)) go(home()); else if (route) render(); }
  if (what === 'full') say('This browser is out of space, so the newest photo or file will not be kept after you close the page.', 'bad'); if (what === 'offline') say('Connection lost. New updates will appear once you are back online.', 'bad');
  if (what === 'notice') { if (x.tone === 'vip' && x.link) { const id = x.link.slice(4); if (S().visits[id] && U.sheet?.n !== 'visit') return open('visit', id); } say(x.text, x.tone === 'bad' ? 'bad' : ''); if (globalThis.Notification?.permission === 'granted' && document.hidden) navigator.serviceWorker?.ready.then(r => r.showNotification('May I Help You', { body: x.text, icon: 'icons/icon-192.png', tag: x.id, data: x.link })); }
});
setInterval(() => $$('[data-due]').forEach(e => { e.textContent = left(+e.dataset.due); e.classList.toggle('over', +e.dataset.due < Date.now()); }), 1000);
setInterval(() => { if (!document.hidden && !U.sheet && !$('video')) render(); }, 60000);

try { const t = localStorage.getItem('mihy-theme'); if (t) document.documentElement.dataset.theme = t; U.ap = sessionStorage.getItem('mihy-ap') || null; U.pap = new URLSearchParams(location.search).get('ap')?.toUpperCase() || localStorage.getItem('mihy-pap'); } catch {}
setup({ shell, home, allow }); splash(calm);
store.start().then(() => { if (!S().airports[U.pap]) U.pap = Object.keys(S().airports)[0]; if (U.ap && !S().airports[U.ap]) U.ap = null; const q = location.hash.slice(1); go(q || (store.server || me().role !== 'passenger' ? '' : 'home'), true); }).catch(e => { $('#app').innerHTML = `<div class="page narrow">${head('We could not open the platform', h(e.message))}${btn('Try again', 'retry', '', 'p')}</div>`; });
if (store.server && navigator.serviceWorker) navigator.serviceWorker.register('sw.js').catch(() => {});
