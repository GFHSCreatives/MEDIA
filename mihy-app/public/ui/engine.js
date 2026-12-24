// Draws pages, keeps typed text safe, and connects buttons and forms to actions. Views register themselves in V, A, F and SH.
import { store } from './store.js';
import { h, T, ic, setLang } from './kit.js';
import { drawAll } from './charts.js';
export const V = {}, A = {}, F = {}, SH = {}, AFTER = {}, U = { q: '', d: {}, err: {}, tab: {}, sheet: null, ap: null }, $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; export let route = '', arg = ''; let shell = () => '', home = () => 'home', allow = () => true, bye = null;
export const setup = o => { shell = o.shell; home = o.home; allow = o.allow; };
try { U.d = JSON.parse(sessionStorage.getItem('mihy-d')) || {}; } catch {} const draft = () => { try { sessionStorage.setItem('mihy-d', JSON.stringify(U.d)); } catch {} };

/* ---------- drawing ---------- */
// Changes only what is different, so moving things keep moving and typed text stays put
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || a.id !== b.id || a.dataset?.r !== b.dataset?.r) return a.replaceWith(b); if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(name === 'open')) a.setAttribute(name, value); for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'open' && !name.startsWith('data-x')) a.removeAttribute(name);
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName) && a !== document.activeElement) { if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.checked; else if (a.type !== 'file' && a.nodeName !== 'SELECT' && a.value !== b.value) a.value = b.value; } if ('keep' in a.dataset || a.nodeName === 'TEXTAREA') return; kids(a, b); if (a.nodeName === 'SELECT' && a !== document.activeElement) a.value = b.value;
}
function kids(a, b) {
  const byId = {}; for (const c of a.children) { const k = c.id || c.dataset.k; if (k) byId[k] = c; } let at = a.firstChild;
  for (const n of [...b.childNodes]) { const k = n.nodeType === 1 && (n.id || n.dataset.k), old = k ? byId[k] : null; if (old) { if (old !== at) a.insertBefore(old, at); else at = at.nextSibling; morph(old, n); } else if (at && !k && !(at.nodeType === 1 && (at.id || at.dataset.k))) { const next = at.nextSibling; morph(at, n); at = next; } else a.insertBefore(n, at); }
  while (at) { const next = at.nextSibling; at.remove(); at = next; }
}
export const into = (el, html) => { const t = document.createElement('template'); t.innerHTML = html; const x = el.cloneNode(false); x.append(document.importNode(t.content, true)); kids(el, x); };
export function render() {
  if (!store.S) return; into($('#app'), shell(V[route](arg), route)); const d = $('#sheet'); if (U.sheet) { const s = SH[U.sheet.n]?.(U.sheet.v); if (s) { d.className = s.kind || ''; into(d, `<div class="sh"><div><h2 id="sheet-title">${s.t}</h2>${s.p ? `<p class="s dim">${s.p}</p>` : ''}</div><button class="x" data-a="close" aria-label="Close">${ic('x')}</button></div><div class="sb">${s.b}</div>`); } else close(); } drawAll(); AFTER[route]?.(arg);
}
function moved(first) { U.q = ''; U.err = {}; bye?.(); bye = null; document.title = `${$('h1')?.textContent || 'Home'} | May I Help You`; if (!first) { scrollTo(0, 0); $('#main')?.focus({ preventScroll: true }); } if (route === 'home') flip(); countUp(); }
export function go(to, first) {
  let [n, ...r] = String(to || home()).split('-'); if (!V[n] || !allow(n)) { n = home(); r = []; } const same = route === n && arg === r.join('-'); route = n; arg = r.join('-'); if (U.sheet && !same) close(); const x = arg ? `${n}-${arg}` : n; if (location.hash.slice(1) !== x) history[first ? 'replaceState' : 'pushState'](null, '', '#' + x);
  if (document.startViewTransition && !calm && !first && !same) document.startViewTransition(() => { render(); moved(); }); else { render(); if (!same || first) moved(first); }
}
export const leaving = f => { bye = f; };
addEventListener('popstate', () => go(location.hash.slice(1), false)); addEventListener('hashchange', () => { if (location.hash.slice(1) !== (arg ? `${route}-${arg}` : route)) go(location.hash.slice(1)); });

/* ---------- side panel, messages ---------- */
let from; export function open(n, v, el) { from = el || document.activeElement; U.err = {}; U.sheet = { n, v }; const d = $('#sheet'); render(); if (U.sheet && !d.open) d.showModal(); ($('[data-first]', d) || $('.sb input:not([type=hidden]):not([type=radio]):not([type=checkbox]), .sb select, .sb textarea', d) || $('.x', d))?.focus(); if (d.className !== 'mid' && matchMedia('(pointer:coarse)').matches) $('.x', d)?.focus(); }
export function close() { const d = $('#sheet'); if (U.sheet?.off) U.sheet.off(); U.sheet = null; if (d.open) d.close(); const id = from?.id; (from?.isConnected ? from : id && document.getElementById(id))?.focus?.({ preventScroll: true }); from = null; }
// Asks before something that cannot be undone. The question names the thing, and Cancel is chosen first.
export function ask(t, p, verb, yes, tone = 'red') { SH.ask = () => ({ kind: 'mid', t, b: `<p>${p}</p><div class="row end"><button class="b" data-a="close" data-first>Cancel</button><button class="b ${tone}" data-a="yes">${verb}</button></div>` }); A.yes = async () => { close(); await yes(); }; open('ask'); }
let tt; export function say(m, tone = '') { const t = $('#toast'); t.textContent = m; t.className = `on ${tone}`; t.popover = 'manual'; try { t.hidePopover(); t.showPopover(); } catch {} clearTimeout(tt); tt = setTimeout(() => { t.classList.remove('on'); setTimeout(() => { try { t.hidePopover(); } catch {} }, 200); }, tone === 'bad' ? 5200 : 3400); }
// Runs an action and tells the person what happened
export async function act(name, p, done) { try { const r = await store.act(name, p); if (done) say(typeof done === 'function' ? done(r) : done); return r; } catch (e) { fail(e); } }
export const fail = e => { if (e.name !== 'Refusal') console.error(e); say(e.name === 'Refusal' ? e.message : 'That did not work. Try once more.', 'bad'); };

/* ---------- buttons, forms, typing ---------- */
Object.assign(A, { go: v => go(v), close: () => close(), sheet: (v, el) => { const [n, ...r] = v.split('|'); open(n, r.join('|'), el); }, tab: v => { const [k, x] = v.split('|'); U.tab[k] = x; render(); countUp(); }, clear: () => { U.q = ''; const f = $('[data-find]'); if (f) f.value = ''; render(); }, lang: v => { setLang(v); render(); } });
addEventListener('click', async e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || /^(SELECT|INPUT)$/.test(b.nodeName) && b.type !== 'radio' && b.type !== 'checkbox') { if (e.target.id === 'sheet' && e.clientX) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); } return; } if (b.type !== 'radio' && b.type !== 'checkbox') e.preventDefault(); if (b.ariaBusy === 'true') return; const f = A[b.dataset.a]; if (!f) return console.error('No action', b.dataset.a); const wait = setTimeout(() => b.ariaBusy = 'true', 120); try { await f(b.dataset.v ?? '', b, e); } catch (x) { fail(x); } finally { clearTimeout(wait); b.ariaBusy = null; } });
addEventListener('input', e => { const t = e.target; if ('find' in t.dataset) { U.q = t.value; return render(); } if (t.form && t.id && t.type !== 'file' && t.type !== 'password') { U.d[t.id] = t.type === 'checkbox' ? t.checked ? t.value : '' : t.type === 'radio' ? t.value : t.value; if (t.type === 'radio') U.d[`${t.form.dataset.f}-${t.name}`] = t.value; draft(); } clear(t); if ('live' in t.dataset) render(); });
addEventListener('change', e => { const t = e.target; if (t.dataset.c) Promise.resolve(A[t.dataset.c](t.value, t, e)).catch(fail); else if (t.nodeName === 'SELECT' && t.id && t.form) { U.d[t.id] = t.value; draft(); if ('live' in t.dataset) render(); } });
const clear = t => { const k = t.form ? `${t.form.dataset.f}-${t.name}` : t.id; if (U.err[k]) { delete U.err[k]; const e = document.getElementById(k + '-e'); if (e) e.textContent = ''; t.removeAttribute('aria-invalid'); } };
let ours; // when we move someone to a mistake, its message must stay until they type
addEventListener('focusin', e => { if (!ours && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.nodeName)) clear(e.target); });
addEventListener('focusout', e => { const t = e.target; if (!t.dataset?.need || !t.form || t.value.trim() || !(t.id in U.d) || U.sheet && !e.relatedTarget) return; bad(t, t.dataset.need); });
const bad = (t, m) => { const k = `${t.form.dataset.f}-${t.name}`; U.err[k] = m; const e = document.getElementById(k + '-e'); if (e) e.textContent = m; t.setAttribute('aria-invalid', 'true'); };
export const wipe = n => { for (const k in U.d) if (k.startsWith(n + '-')) delete U.d[k]; draft(); };
addEventListener('submit', async e => {
  e.preventDefault(); const fm = e.target, n = fm.dataset.f, miss = $$('[data-need]', fm).filter(t => !t.value.trim() && !t.closest('[hidden]')); U.err = {}; if (miss.length) { miss.forEach(t => bad(t, t.dataset.need)); ours = 1; miss[0].focus(); ours = 0; return miss[0].scrollIntoView({ block: 'center' }); }
  const p = {}; for (const [k, v] of new FormData(fm)) k.endsWith('[]') ? (p[k.slice(0, -2)] ||= []).push(v) : p[k] = v; const b = e.submitter; if (b?.name) p[b.name] = b.value; if (b?.ariaBusy === 'true') return; const wait = setTimeout(() => { if (b) b.ariaBusy = 'true'; }, 120);
  try { if (await F[n](p, fm.dataset.v, fm) !== false) { wipe(n); render(); } } catch (x) { if (x.name === 'Refusal' && x.field && (document.getElementById(`${n}-${x.field}`) || document.getElementById(`${n}-${x.field}-e`))) { U.err[`${n}-${x.field}`] = x.message; render(); const t = document.getElementById(`${n}-${x.field}`) || $(`[name="${x.field}"]`, fm); ours = 1; t?.focus(); ours = 0; t?.setAttribute('aria-invalid', 'true'); document.getElementById(`${n}-${x.field}-e`)?.scrollIntoView({ block: 'center' }); } else fail(x); } finally { clearTimeout(wait); if (b) b.ariaBusy = null; }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && U.sheet) { e.preventDefault(); close(); } if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.nodeName) && !U.sheet) { const f = $('[data-find]'); if (f) { e.preventDefault(); f.focus(); } } if (e.target.getAttribute?.('role') === 'button' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('cancel', e => { if (e.target.id === 'sheet') { e.preventDefault(); close(); } }, true);

/* ---------- movement ---------- */
export function flip() { if (calm) return; const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', c = $$('.flap i').map((e, i) => ({ e, c: e.textContent, n: 4 + i % 14 + Math.floor(i / 14) * 2 })), id = setInterval(() => { let live = 0; for (const x of c) if (x.n-- > 0) { live = 1; x.e.textContent = A[Math.floor(Math.random() * 36)]; } else x.e.textContent = x.c; if (!live) clearInterval(id); }, 55); }
export function countUp() { if (calm) return; const l = $$('[data-up]').map(e => ({ e, m: /^(\D*)([\d,.]+)(.*)$/s.exec(e.textContent) })).filter(x => x.m).map(x => { const s = x.m[2], v = +s.replace(/,/g, ''), n = (s.split('.')[1] || '').length; return { ...x, v, full: x.e.textContent, f: k => x.m[1] + (v * k).toLocaleString('en-IN', { minimumFractionDigits: n, maximumFractionDigits: n }) + x.m[3] }; }), t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / 600), z = 1 - (1 - k) ** 3; for (const x of l) if (x.e.isConnected) x.e.firstChild.data = k < 1 ? x.f(z) : x.full; if (k < 1) requestAnimationFrame(step); }; if (l.length) requestAnimationFrame(step); }
