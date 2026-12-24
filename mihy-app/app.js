// Views and actions. State lives in S (records, saved) and U (this screen only).
{
const KEY = 'mihy-v1', $ = (q, el = document) => el.querySelector(q), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const h = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
let S, U = { q: '', cat: 'all', range: 7, week: 0, stars: 0, d: {}, err: {} }, route = 'passenger';

/* ---------- save and share between tabs ---------- */
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(KEY + '-d', JSON.stringify(U.d)); } catch {} }
function load() { try { const x = JSON.parse(localStorage.getItem(KEY)); U.d = JSON.parse(localStorage.getItem(KEY + '-d')) || {}; if (x?.v === 1) return x; } catch {} }
addEventListener('storage', e => { if (e.key === KEY && e.newValue) { S = JSON.parse(e.newValue); render(); } });

/* ---------- words ---------- */
const HI = {
  'May I help you?': 'क्या मैं आपकी सहायता कर सकता हूँ?', 'Ask, and our team comes to you anywhere in the terminal.': 'बताइए, हमारी टीम टर्मिनल में कहीं भी आपके पास आएगी।',
  'Request help': 'सहायता माँगें', 'Give feedback': 'सुझाव दें', 'What do you need?': 'आपको क्या चाहिए?', 'Departures': 'प्रस्थान', 'Time': 'समय', 'To': 'गंतव्य', 'Gate': 'गेट', 'Status': 'स्थिति',
  'Boarding': 'बोर्डिंग', 'On time': 'समय पर', 'Delayed': 'विलंब', 'Lost something?': 'कुछ खो गया?', 'Describe it once. We check it against everything handed in.': 'एक बार बताइए। हम मिली हुई हर वस्तु से मिलान करेंगे।', 'Report a lost item': 'खोई वस्तु बताएँ',
  'How was your visit?': 'आपका अनुभव कैसा रहा?', 'Every message reaches the duty manager.': 'हर संदेश ड्यूटी मैनेजर तक पहुँचता है।', 'Your name': 'आपका नाम', 'Flight number (optional)': 'उड़ान संख्या (वैकल्पिक)', 'Where are you now?': 'आप अभी कहाँ हैं?',
  'People travelling with you': 'कुल यात्री', 'Anything we should know? (optional)': 'कुछ और बताना चाहेंगे? (वैकल्पिक)', 'Send request': 'अनुरोध भेजें', 'Enter a name so our helper can find you.': 'नाम लिखें ताकि सहायक आपको पहचान सके।',
  'Track your request': 'अनुरोध की स्थिति देखें', 'Finding a helper': 'सहायक खोजा जा रहा है', 'is on the way': 'आ रहे हैं', 'is with you': 'आपके साथ हैं', 'All done. Safe travels.': 'सेवा पूरी हुई। शुभ यात्रा।',
  'The control room can see your request.': 'कंट्रोल रूम को आपका अनुरोध मिल गया है।', 'Please stay near': 'कृपया यहीं रहें:', 'Your PIN': 'आपका पिन', 'Tell it to your helper when you meet. It proves they are ours.': 'मिलने पर सहायक को बताएँ। इससे पुष्टि होगी कि वे हमारे कर्मचारी हैं।',
  'Request received': 'अनुरोध मिला', 'Helper assigned': 'सहायक तय हुआ', 'Helper reached you': 'सहायक पहुँचे', 'Finished': 'पूरा हुआ', 'Cancel request': 'अनुरोध रद्द करें', 'How did we do?': 'सेवा कैसी रही?', 'Send rating': 'रेटिंग भेजें', 'Tell us more (optional)': 'और बताएँ (वैकल्पिक)', 'Thank you for rating us.': 'रेटिंग के लिए धन्यवाद।',
  'In an emergency, call 112 or tell the nearest staff member.': 'आपातकाल में 112 पर कॉल करें या पास के कर्मचारी को बताएँ।', 'Back': 'वापस', 'Home': 'मुख्य पृष्ठ', 'Track': 'स्थिति', 'You': 'आप', 'Request another service': 'दूसरी सेवा माँगें', 'This request was cancelled.': 'यह अनुरोध रद्द किया गया।',
};
const T = s => S.lang === 'hi' ? HI[s] || s : s, nm = o => S.lang === 'hi' ? o.hi : o.n;

/* ---------- small parts ---------- */
const P = {
  wheel: '<circle cx="10" cy="16" r="5"/><circle cx="9" cy="3.5" r="1.6"/><path d="M9 7v5h6l3 6h2M9 9.5h5"/>', elder: '<circle cx="10" cy="4" r="2"/><path d="M10 8l-2 6 3 2v5M8 14l-2 7M10 9l5 3M16 12v9"/>',
  family: '<circle cx="7" cy="5" r="2.2"/><circle cx="17" cy="11" r="1.8"/><path d="M7 9v6m0 0-2 6m2-6 2 6M7 10l8 4M17 15v3m0 0-1.5 3M17 18l1.5 3"/>', guide: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><path d="m9 10 2 2 4-4"/>',
  lang: '<path d="M3 5h10v8H7l-4 3zM21 10v11l-4-3h-6v-2M8 8v2M6 8h4"/>', bags: '<rect x="5" y="8" width="14" height="12" rx="2"/><path d="M9 8V4h6v4M9 12v4M15 12v4"/>', med: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', cols: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  team: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3 3 0 0 1 0 6M18 14c2 1 3 3 3 6"/>', msg: '<path d="M4 5h16v11H9l-5 4z"/>', lost: '<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>', goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', chart: '<path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6"/>', log: '<path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7"/>', task: '<path d="M4 6l2 2 3-4M4 16l2 2 3-4M12 7h8M12 17h8"/>', tally: '<path d="M6 5v14M10 5v14M14 5v14M18 5v14M3 16 21 8"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path class="draw" d="m8 12 3 3 5-6"/>', dot: '<circle cx="12" cy="12" r="9"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', star: '<path d="m12 3 2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z"/>', warn: '<path d="M12 4 2.500 20h19zM12 10v4M12 17v.1"/>',
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const btn = (t, a, v = '', c = '') => `<button class="b ${c}" data-a="${a}" data-v="${h(v)}">${t}</button>`;
const clock = t => new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
const day = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const when = t => dayStart(t) === dayStart(Date.now()) ? clock(t) : `${day(t)}, ${clock(t)}`;
const dday = s => day(new Date(s + 'T12:00'));
const dfull = s => new Date(s + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const logo = `<svg class="logo" viewBox="40 60 1820 670" role="img" aria-label="Global"><defs><linearGradient id="lg"><stop stop-color="#f58a1f"/><stop offset="1" stop-color="#e2571e"/></linearGradient></defs><path d="${LOGO.arc}" fill="url(#lg)"/><path d="${LOGO.letters.join('')}" fill="#fff" fill-rule="evenodd"/></svg>`;
const person = id => S.staff.find(s => s.id === id), req = id => S.requests.find(q => q.id === id);
const here = k => S[k].filter(x => x.ap === S.ap), airport = () => AIRPORTS.find(a => a.id === S.ap);
const inits = n => n.split(' ').map(x => x[0]).join('').slice(0, 2);
const dueAt = q => q.t.new + S.reach[q.type] * MIN;
function dueText(at) { const d = at - Date.now(), a = Math.abs(d), m = Math.floor(a / MIN), s = String(Math.floor(a % MIN / 1000)).padStart(2, '0'), t = m > 90 ? Math.floor(m / 60) + ' h' : `${m}:${s}`; return d < 0 ? `${t} past target` : `${t} left`; }
const due = q => `<span class="due ${dueAt(q) < Date.now() ? 'over' : ''}" data-due="${dueAt(q)}">${dueText(dueAt(q))}</span>`;
const head = (t, p, act = '') => `<div class="head"><div><h1>${t}</h1><p>${p}</p></div>${act ? `<div class="row">${act}</div>` : ''}</div>`;
const field = (id, label, extra = '') => `<div><label for="${id}">${label}</label><input class="f" id="${id}" data-d value="${h(U.d[id])}" ${extra}><div class="err" id="${id}-e" role="alert">${U.err[id] || ''}</div></div>`;
const area = (id, label) => `<div style="margin-bottom:14px"><label for="${id}">${label}</label><textarea class="f" id="${id}" data-d>${h(U.d[id])}</textarea><div class="err" id="${id}-e" role="alert">${U.err[id] || ''}</div></div>`;
const zoneSel = (id, label) => `<div><label for="${id}">${label}</label><select class="f" id="${id}" data-d>${Object.entries(ZONES).map(([k, z]) => `<option value="${k}" ${(U.d[id] || 'ent') === k ? 'selected' : ''}>${nm(z)}</option>`).join('')}</select><div class="err"></div></div>`;
const seg = (a, cur, items) => `<div class="seg" role="group">${items.map(([v, t]) => `<button data-a="${a}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;
const search = (id, label) => `<div class="search">${ic('lost')}<input class="f" id="${id}" type="search" placeholder="${label}" aria-label="${label}" data-find value="${h(U.q)}"></div>`;
const hit = (...t) => t.join(' ').toLowerCase().includes(U.q.trim().toLowerCase());
const empty = (t, p, b = '') => `<div class="stack2" style="padding:28px 18px;justify-items:start"><h3>${t}</h3><p class="dim s">${p}</p>${b}</div>`;

/* ---------- today’s figures ---------- */
function today() {
  const rq = here('requests').filter(q => dayStart(q.t.new) === dayStart(Date.now()) || Date.now() - q.t.new < 6 * HOUR), met = rq.filter(q => q.t.helping), rated = rq.filter(q => q.rating);
  return { all: rq, wait: rq.filter(q => q.status === 'new'), ontime: met.length ? 100 * met.filter(q => q.t.helping <= dueAt(q)).length / met.length : null, csat: rated.length ? rated.reduce((a, q) => a + q.rating, 0) / rated.length : null };
}
const NAV = {
  passenger: [['passenger', 'Home', 'home'], ['passenger-request', 'Request help', 'guide'], ['passenger-track', 'Track', 'map']],
  staff: [['staff', 'My shift', 'task'], ['staff-log', 'Log a query', 'tally']],
  control: [['control', 'Live terminal', 'map'], ['control-requests', 'Requests', 'cols'], ['control-roster', 'Roster', 'cal'], ['control-team', 'Team', 'team'], ['control-feedback', 'Feedback', 'msg'], ['control-lost', 'Lost items', 'lost'], ['control-targets', 'Targets', 'goal']],
  client: [['client', 'Performance', 'chart'], ['client-record', 'Activity record', 'log']],
};
const ROLES = [['passenger', 'Passenger'], ['staff', 'Staff'], ['control', 'Control room'], ['client', 'AAI view']];
const role = () => route.split('-')[0];
const count = r => r === 'control-requests' ? here('requests').filter(q => q.status === 'new').length : r === 'control-feedback' ? here('complaints').filter(c => c.status === 'open').length : r === 'staff' && busy(S, person(S.me)) ? 1 : 0;

/* ---------- passenger ---------- */
function flights() {
  const base = Math.ceil(Date.now() / (5 * MIN)) * 5 * MIN;
  return [[15, 'DELHI', '2', 'Boarding'], [40, 'MUMBAI', '1', 'On time'], [65, 'KOLKATA', '4', 'Delayed'], [95, 'CHENNAI', '3', 'On time'], [130, 'HYDERABAD', '2', 'On time']].map(([m, ...r]) => [clock(base + m * MIN), ...r]);
}
const flap = t => `<span class="flap" aria-label="${t}">${[...t].map(c => `<i aria-hidden="true">${c}</i>`).join('')}</span>`;
const PLANE = '<path d="M0 34c40-14 90-18 170-18h110c30 0 52 10 62 22-8 10-30 14-60 14H70C38 52 12 46 0 34z" fill="#fff"/><path d="M70 52h212c30 0 52-4 60-14-60 8-230 10-342-4 12 12 38 18 70 18z" fill="#cfc6c0"/><path d="M8 34-22-28h34l48 48z" fill="#e2571e"/><path d="M196 36 120 96h-30l44-60z" fill="#a89c95"/><path d="M4 32-26 20h22l36 10z" fill="#c9bfb9"/><rect x="138" y="58" width="42" height="16" rx="8" fill="#e2571e"/><path d="M310 27c10 1 18 4 23 8h-28z" fill="#3a3838"/><path d="M90 30h200" stroke="#6b6663" stroke-width="6" stroke-dasharray="6 9"/>';
const scene = `<svg viewBox="0 0 1200 540" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#f08a3c"/><stop offset=".75" stop-color="#ffdca6"/></linearGradient><linearGradient id="fl" x2="0" y2="1"><stop stop-color="#5a5452"/><stop offset="1" stop-color="#3a3636"/></linearGradient></defs>
<path fill="url(#sky)" d="M0 0h1200v540H0z"/><circle cx="880" cy="300" r="74" fill="#fff3da"/>
<g class="cl" fill="#fff" opacity=".5"><path d="M90 250c10-24 44-26 56-6 20-8 40 2 42 20H70c0-8 8-14 20-14zM1010 190c10-22 40-24 52-4 18-8 38 2 40 18H990c0-8 8-14 20-14zM560 290c8-16 30-18 40-4 14-6 28 2 30 14H546c0-6 6-10 14-10z"/></g>
<path d="M0 360c160-34 300-30 460-12s380 16 740-14v80H0z" fill="#c9784a"/><path d="M0 382h1200v70H0z" fill="#8d6a5a"/><path d="M0 410h1200" stroke="#ffe9cf" stroke-width="4" stroke-dasharray="46 34"/>
<g><path d="M300 384V286h16v98z" fill="#7a4a36"/><path d="M284 286l8-30h32l8 30z" fill="#5a3528"/><path d="M290 262h36" stroke="#ffd9a0" stroke-width="8"/></g>
<g class="plane"><g transform="scale(.82)">${PLANE}</g></g>
<g transform="translate(455 338) scale(1.05)">${PLANE}</g>
<path d="M0 446h1200v94H0z" fill="url(#fl)"/><path d="M700 446l200 94M500 446 300 540M600 446v94M900 446l420 94M300 446-120 540" stroke="#6e6765" stroke-width="2"/>
<g stroke="#2b2a2a" fill="none"><path d="M0 446h1200" stroke-width="12"/><path d="M100 0v446M433 0v446M767 0v446M1100 0v446" stroke-width="9"/><path d="M0 130h1200" stroke-width="5"/></g>
<g fill="#2b2a2a"><path d="M70 470h150v12H70zM80 440h38v32H80zM126 440h38v32h-38zM172 440h38v32h-38zM86 482h8v26h-8zM196 482h8v26h-8zM980 470h150v12H980zM990 440h38v32h-38zM1036 440h38v32h-38zM1082 440h38v32h-38zM996 482h8v26h-8zM1106 482h8v26h-8z"/></g></svg>`;
const mineOpen = () => { const q = req(S.mine); return q && (q.status !== 'cancelled') && !q.rating ? q : null; };
const V = {};
V.passenger = () => {
  const q = mineOpen();
  return `<section class="hero">${scene}<div class="hang"><div class="sign"><div class="qm" aria-hidden="true">?</div><div><h1>${T('May I help you?')}</h1><p>${T('Ask, and our team comes to you anywhere in the terminal.')}</p></div></div></div>
  <div class="cta">${btn(T('Request help'), 'go', 'passenger-request', 'p')}${btn(T('Give feedback'), 'feedback')}</div></section>
  <div class="page">${q ? `<button class="live" data-a="go" data-v="passenger-track">${ic(q.type)}<span class="grow"><b>${nm(SERVICES[q.type])}</b><br><span class="s">${h(trackTitle(q))}</span></span><b class="acc">${T('Track your request')}</b></button>` : ''}
  <section class="sec" style="margin-top:4px"><h2>${T('What do you need?')}</h2><div class="svc">${Object.entries(SERVICES).map(([k, s]) => `<button data-a="ask" data-v="${k}">${ic(k)}<span><b>${nm(s)}</b><span>${S.lang === 'hi' ? s.dh : s.d}</span></span></button>`).join('')}
  <button data-a="lostform">${ic('lost')}<span><b>${T('Lost something?')}</b><span>${T('Report a lost item')}</span></span></button></div></section>
  <section class="sec"><h2>${T('Departures')}</h2><div class="board"><div class="r hd"><span>${T('Time')}</span><span>${T('To')}</span><span>${T('Gate')}</span><span class="st">${T('Status')}</span></div>
  ${flights().map(f => `<div class="r">${flap(f[0])}${flap(f[1])}${flap(f[2])}<span class="st ${f[3] === 'Delayed' ? 'late' : ''}">${T(f[3])}</span></div>`).join('')}</div><p class="note" style="margin-top:8px">Sample departures, not live flight data.</p></section></div>`;
};
V['passenger-request'] = () => {
  const ty = U.d['r-type'] || 'wheel';
  return `<div class="page narrow">${head(T('Request help'), T('Ask, and our team comes to you anywhere in the terminal.'))}<form class="card pad" data-f="request" novalidate>
  <fieldset class="pick"><legend>${T('What do you need?')}</legend>${Object.entries(SERVICES).map(([k, s]) => `<label><input type="radio" name="type" id="ty-${k}" value="${k}" data-a="type" ${k === ty ? 'checked' : ''}><span>${ic(k)}${nm(s)}</span></label>`).join('')}</fieldset>
  ${ty === 'med' ? `<p class="bad" style="margin-bottom:14px"><b>${T('In an emergency, call 112 or tell the nearest staff member.')}</b></p>` : ''}
  <div class="two">${zoneSel('r-zone', T('Where are you now?'))}${field('r-name', T('Your name'), 'autocomplete="name"')}${field('r-flight', T('Flight number (optional)'), 'autocapitalize="characters"')}
  <div><label for="r-party">${T('People travelling with you')}</label><select class="f" id="r-party" data-d>${[1, 2, 3, 4, 5, 6].map(n => `<option ${String(U.d['r-party']) === String(n) ? 'selected' : ''}>${n}</option>`).join('')}</select><div class="err"></div></div></div>
  ${area('r-note', T('Anything we should know? (optional)'))}<button class="b p w">${T('Send request')}</button></form></div>`;
};
const trackTitle = q => { const s = person(q.staff)?.name; return q.status === 'new' ? T('Finding a helper') : q.status === 'assigned' ? `${s} ${T('is on the way')}` : q.status === 'helping' ? `${s} ${T('is with you')}` : q.status === 'cancelled' ? T('This request was cancelled.') : T('All done. Safe travels.'); };
V['passenger-track'] = () => {
  const q = req(S.mine);
  if (!q) return `<div class="page narrow">${head(T('Track your request'), 'You have no request in progress.')}<div class="card">${empty('Need a hand?', 'Send a request and you can follow your helper here.', btn(T('Request help'), 'go', 'passenger-request', 'p'))}</div></div>`;
  const at = { new: 60, assigned: 300, helping: 520, done: 520, cancelled: 60 }[q.status], s = person(q.staff);
  const steps = [['Request received', q.t.new], ['Helper assigned', q.t.assigned], ['Helper reached you', q.t.helping], ['Finished', q.t.done]];
  return `<div class="page"><div class="track"><div class="stack2"><div class="lane"><h1>${h(trackTitle(q))}</h1><p>${q.status === 'new' ? T('The control room can see your request.') : ''} ${q.status === 'new' || q.status === 'assigned' ? `${T('Please stay near')} ${nm(ZONES[q.zone])}.` : nm(SERVICES[q.type])}</p>
  <svg viewBox="0 0 620 170" aria-hidden="true"><path d="M60 130Q310 10 560 130" fill="none" stroke="#5c5755" stroke-width="14" stroke-linecap="round"/><path d="M60 130Q310 10 560 130" fill="none" stroke="#f58a1f" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${{ new: 0.1, assigned: 50, helping: 100, done: 100, cancelled: .1 }[q.status]} 200"/>
  <circle cx="560" cy="130" r="22" fill="#fff"/><text x="560" y="137" text-anchor="middle" font-size="18" font-weight="600" fill="#2b2a2a">${T('You')}</text>
  <g class="walk" transform="translate(${at} ${{ 60: 130, 300: 70, 520: 113 }[at]})"><circle r="24" fill="#e2571e"/><text y="7" text-anchor="middle" font-size="19" font-weight="600" fill="#fff">${s ? inits(s.name) : '?'}</text></g></svg>
  ${q.status === 'new' || q.status === 'assigned' ? `<p class="num" data-due="${dueAt(q)}" style="font-size:22px;color:#fff">${dueText(dueAt(q))}</p>` : ''}</div>
  ${q.status === 'done' ? `<div class="card pad">${q.rating ? `<h2>${T('Thank you for rating us.')}</h2><p style="margin-top:12px">${btn(T('Request another service'), 'go', 'passenger-request', 'p')}</p>` : `<form data-f="rate"><h2>${T('How did we do?')}</h2><div class="stars" style="margin:10px 0">${[1, 2, 3, 4, 5].map(n => `<button type="button" id="st${n}" class="${n <= U.stars ? 'on' : ''}" data-a="star" data-v="${n}" aria-label="${n} of 5" aria-pressed="${n === U.stars}">${ic('star')}</button>`).join('')}</div>${area('rate-note', T('Tell us more (optional)'))}<button class="b p" ${U.stars ? '' : 'disabled style="opacity:.55"'}>${T('Send rating')}</button></form>`}</div>` : ''}</div>
  <div class="card pad stack2">${q.status === 'new' || q.status === 'assigned' ? `<div><span class="lab">${T('Your PIN')}</span><div class="pin">${q.pin}</div><p class="s dim">${T('Tell it to your helper when you meet. It proves they are ours.')}</p></div>` : ''}
  ${s ? `<p>${h(s.name)}<br><span class="s dim">${h(s.langs.join(', '))}</span></p>` : ''}
  <ol class="steps">${steps.map(([t, x]) => `<li class="${x ? 'on' : ''}">${ic(x ? 'ok' : 'dot')}<span class="grow">${T(t)}</span>${x ? `<span class="s dim">${clock(x)}</span>` : ''}</li>`).join('')}</ol>
  ${q.status === 'new' || q.status === 'assigned' ? btn(T('Cancel request'), 'askcancel', q.id) : ''}</div></div></div>`;
};

/* ---------- staff ---------- */
V.staff = () => {
  const me = person(S.me), q = busy(S, me), left = CHECKLIST.length - me.checks.length, shift = shiftOf(S, me, Date.now());
  const done = S.requests.filter(x => x.staff === me.id && x.status === 'done'), rated = done.filter(x => x.rating);
  const other = here('requests').filter(x => x.status === 'new');
  return `<div class="page">${head(`Hello, ${h(me.name.split(' ')[0])}`, `Rostered today: ${SHIFTS[shift][0].toLowerCase()}, ${SHIFTS[shift][1]}. ${me.duty ? `On duty since ${when(me.since)}.` : 'You are not checked in.'}`,
    `<label class="s" for="me" style="margin:0">Signed in as</label><select class="f" id="me" data-c="me" style="width:auto">${here('staff').map(s => `<option value="${s.id}" ${s.id === me.id ? 'selected' : ''}>${h(s.name)}</option>`).join('')}</select>`)}
  <div class="ops"><div class="stack2">${!me.duty ? `<form class="card pad" data-f="checkin"><h2>Check in for duty</h2><p class="dim" style="margin:4px 0 14px">Type the four-digit code shown at the help desk. In this sample it is 2580.</p>${passOk(me) ? `${field('code', 'Desk code', 'inputmode="numeric" maxlength="4" autocomplete="off"')}<button class="b p">Check in</button>` : `<p class="bad">Your airport entry pass ended on ${dday(me.pass)}. Ask the control room to record the renewed pass before you check in.</p>`}</form>`
    : q ? `<div class="lane"><p style="margin:0" class="row sp"><span>${q.id}, ${SERVICES[q.type].n}</span>${q.status === 'assigned' ? `<b class="num" data-due="${dueAt(q)}">${dueText(dueAt(q))}</b>` : ''}</p><h1 style="margin-top:8px">${q.status === 'assigned' ? `Go to ${ZONES[q.zone].n}` : `Helping ${h(q.name)}`}</h1><p>${h(q.name)}, ${q.party} ${q.party > 1 ? 'people' : 'person'}${q.flight ? `, flight ${h(q.flight)}` : ''}</p>${q.note ? `<p>“${h(q.note)}”</p>` : ''}</div>
      ${q.status === 'assigned' ? `<form class="card pad" data-f="pin">${field('pin', 'Passenger’s PIN', 'inputmode="numeric" maxlength="4" autocomplete="off"')}<p class="s dim" style="margin-bottom:12px">Sample passenger’s PIN: ${q.pin}</p><button class="b p w">Confirm I have reached them</button></form>` : `<div class="card pad stack2"><p>Stay until the passenger is settled, then close the request.</p>${btn('Finish request', 'finish', q.id, 'p w')}</div>`}`
    : `<div class="card">${empty('No request assigned to you', other.length ? `${other.length} waiting in the terminal. The control room will assign you, or you can take one.` : 'You will see the next one here as soon as the control room assigns it.')}${other.length && passOk(me) ? `<div class="list" style="border-top:1px solid var(--line)">${other.map(x => `<div class="li">${ic(x.type)}<span class="grow"><b>${h(x.name)}</b><br><span class="s dim">${SERVICES[x.type].n}, ${ZONES[x.zone].n}</span></span>${btn('Take it', 'assign', x.id + '|' + me.id)}</div>`).join('')}</div>` : ''}</div>`}
  <div class="row">${me.duty ? btn(ic('warn') + 'Call control room', 'alert') : ''}${btn('Hand in a found item', 'foundform')}${me.duty ? btn('End my shift', 'checkout') : ''}</div></div>
  <div class="stack2"><div class="card pad"><h2>Before you start</h2><p class="s dim" style="margin:2px 0 8px">${left ? `${left} of ${CHECKLIST.length} left` : 'All checks complete'}</p>${CHECKLIST.map((c, i) => `<label class="tick"><input type="checkbox" id="ck${i}" data-c="check" value="${i}" ${me.checks.includes(i) ? 'checked' : ''}>${c}</label>`).join('')}</div>
  <div class="card pad"><h2>Your day</h2><p style="margin-top:8px"><b class="num" style="font-size:30px">${done.length}</b> ${done.length === 1 ? 'request' : 'requests'} finished</p><p class="dim s">${rated.length ? `Passengers rated you ${(rated.reduce((a, x) => a + x.rating, 0) / rated.length).toFixed(1)} of 5` : 'No ratings yet'}</p></div></div></div></div>`;
};
V['staff-log'] = () => {
  const t = S.tally[S.ap], sum = t.reduce((a, b) => a + b, 0);
  return `<div class="page">${head('Log a query', `Tap once for each person who asks at the desk. ${sum} today at ${airport().name}.`, U.last != null ? btn('Undo last tap', 'untap') : '')}<div class="tap">${QUERIES.map((q, i) => `<button class="card" id="tap${i}" data-a="tap" data-v="${i}"><span>${q}</span><span class="num">${t[i]}</span></button>`).join('')}</div></div>`;
};

/* ---------- control room ---------- */
V.control = () => {
  const t = today(), duty = here('staff').filter(s => s.duty), free = duty.filter(s => !busy(S, s)), open = here('requests').filter(q => q.status === 'new' || q.status === 'assigned');
  const slots = {}, spot = (z, fromEnd) => { const [x, y, w, hh] = ZONES[z].r, n = slots[z] = (slots[z] || 0) + 1; const per = Math.max(1, Math.floor((w - 2) / (innerWidth < 768 ? 12 : 7))), k = n - 1; return `--x:calc(${x + w} - var(--pad) - ${k % per} * var(--gap));--y:${y + hh * .68 - Math.floor(k / per) * 7}`; };
  const late = open.filter(q => dueAt(q) < Date.now()), exp = here('staff').filter(s => !passOk(s)), alerts = here('log').filter(l => l.alert && !l.seen);
  const wait = t.wait.sort((a, b) => dueAt(a) - dueAt(b));
  return `<div class="page">${head('Live terminal', `${airport().name}, ${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}`, btn('Add a walk-in request', 'walkin'))}
  <div class="kpis"><div><b class="num ${wait.length ? 'acc' : ''}">${wait.length}</b><span>waiting for a helper</span></div><div><b class="num">${free.length}<span style="display:inline"> of ${duty.length}</span></b><span>on-duty staff free</span></div><div><b class="num">${t.ontime == null ? 'None yet' : Math.round(t.ontime) + '%'}</b><span>reached within target today</span></div><div><b class="num">${t.csat == null ? 'None yet' : t.csat.toFixed(1)}</b><span>average rating of 5 today</span></div></div>
  <div class="ops"><div><div class="plan">
  <svg class="ap" viewBox="0 0 1000 110" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${[90, 330, 570, 815].map((x, i) => `<g transform="translate(${x} 4) scale(.62)" fill="${i === 2 ? '#e2571e' : '#8a8582'}"><path d="M50 160V60L0 92V76l50-40V14c0-20 20-20 20 0v22l50 40v16L70 60v100z"/></g>`).join('')}</svg>
  ${Object.entries(ZONES).map(([k, z]) => `<div class="z ${k === 'desk' ? 'dk' : open.some(q => q.zone === k) ? 'hot' : ''}" style="left:${z.r[0]}%;top:${z.r[1]}%;width:${z.r[2]}%;height:${z.r[3]}%">${z.n}</div>`).join('')}
  ${wait.map(q => `<button class="ask" style="${spot(q.zone)}" data-a="req" data-v="${q.id}" aria-label="${SERVICES[q.type].n} request at ${ZONES[q.zone].n}, waiting">${ic(q.type)}</button>`).join('')}
  ${duty.map(s => `<button class="dot ${busy(S, s) ? 'busy' : ''}" style="${spot(s.zone)}" data-a="who" data-v="${s.id}" aria-label="${h(s.name)}, ${ZONES[s.zone].n}, ${busy(S, s) ? 'busy' : 'free'}">${inits(s.name)}</button>`).join('')}</div>
  <div class="key"><span><i style="background:#fff"></i>Free helper</span><span><i style="background:#7ed6c5"></i>Helping</span><span><i style="background:#e2571e;border-radius:3px"></i>Passenger waiting</span><span>Positions come from the last task or check-in.</span></div></div>
  <div class="stack2"><div class="card"><h2 style="padding:16px 16px 10px">Waiting now</h2>${wait.length ? `<div class="list" style="border-top:1px solid var(--line)">${wait.map(q => `<div><div class="li">${ic(q.type)}<span class="grow"><b>${h(q.name)}</b><br><span class="s dim">${SERVICES[q.type].n}, ${ZONES[q.zone].n}</span></span>${due(q)}</div><div class="row" style="margin-top:10px">${btn('Choose a helper', 'req', q.id, 'p')}</div></div>`).join('')}</div>` : empty('Nobody is waiting', 'New requests appear here and on the terminal plan.')}</div>
  <div class="card"><h2 style="padding:16px 16px 10px">Needs attention</h2><div class="list" style="border-top:1px solid var(--line)">${[
    ...alerts.map(l => `<div class="li"><span class="bad">${ic('warn')}</span><span class="grow"><b>${h(l.who)} called the control room</b><br><span class="s dim">${when(l.t)}, near ${h(l.at)}</span></span>${btn('Mark handled', 'seen', l.t)}</div>`),
    ...late.map(q => `<div class="li"><span class="bad">${ic('warn')}</span><span class="grow">${h(q.name)} is past the target time</span>${btn('Open', 'req', q.id)}</div>`),
    ...exp.map(s => `<div class="li"><span class="bad">${ic('warn')}</span><span class="grow">${h(s.name)}’s entry pass ended ${dday(s.pass)}</span>${btn('Open', 'who', s.id)}</div>`),
    gapList().length ? `<div class="li"><span class="bad">${ic('cal')}</span><span class="grow">${gapList().length} ${gapList().length > 1 ? 'shifts are' : 'shift is'} short this week</span>${btn('Open roster', 'go', 'control-roster')}</div>` : ''].filter(Boolean).join('') || '<div class="dim">Nothing right now.</div>'}</div></div></div></div></div>`;
};
const COLS = [['new', 'Waiting'], ['assigned', 'On the way'], ['helping', 'Helping'], ['done', 'Finished']];
V['control-requests'] = () => `<div class="page">${head('Requests', 'Open a waiting request to choose a helper. Helpers move it on from their phones.', btn('Add a walk-in request', 'walkin', '', 'p'))}<div class="bar">${search('rq-find', 'Search name, flight or ID')}</div>
  <div class="kan" tabindex="0" aria-label="Request board">${COLS.map(([k, t]) => { const l = here('requests').filter(q => q.status === k && hit(q.name, q.flight, q.id, person(q.staff)?.name || '')).sort((a, b) => k === 'done' ? b.t.done - a.t.done : a.t.new - b.t.new); return `<section class="col"><h2>${t}<span class="num">${l.length}</span></h2>${l.map(q => `<article class="card rq" style="view-transition-name:${q.id}"><div class="row nw sp"><b>${h(q.name)}</b><span class="meta">${q.id}</span></div><p class="s">${SERVICES[q.type].n}, ${ZONES[q.zone].n}</p><p class="s dim">${q.staff ? h(person(q.staff).name) : 'No helper yet'}</p>${k === 'done' ? `<p class="s">${q.rating ? `Rated ${q.rating} of 5` : 'Not rated yet'}</p>` : k === 'helping' ? '' : due(q)}<div>${btn(k === 'new' ? 'Choose a helper' : 'Open', 'req', q.id, k === 'new' ? 'p w' : 'w')}</div></article>`).join('') || `<p class="s dim" style="padding:6px">${U.q ? 'No match' : 'Empty'}</p>`}</section>`; }).join('')}</div></div>`;

const monday = () => { const d = dayStart(Date.now()); return addDays(d, -((new Date(d).getDay() + 6) % 7) + U.week * 7); };
function gapList() { const m = monday(), out = []; for (let i = 0; i < 7; i++) for (const c of 'MAN') { const d = addDays(m, i); if (d < dayStart(Date.now())) continue; const n = here('staff').filter(s => shiftOf(S, s, d) === c).length; if (n < airport().min[c]) out.push([d, c, airport().min[c] - n]); } return out; }
V['control-roster'] = () => {
  const m = monday(), days = Array.from({ length: 7 }, (_, i) => addDays(m, i)), g = gapList(), T0 = iso(Date.now()), team = here('staff');
  const breach = team.flatMap(s => days.filter(d => shiftOf(S, s, d) === 'M' && shiftOf(S, s, addDays(d, -1)) === 'N').map(d => `${s.name} has a morning shift right after a night shift on ${day(d)}.`).concat(days.every(d => works(shiftOf(S, s, d))) ? [`${s.name} has no weekly off.`] : []));
  return `<div class="page">${head(`Roster, ${day(m)} to ${day(days[6])}`, g.length ? `${g.length} ${g.length > 1 ? 'shifts are' : 'shift is'} below the contract minimum. Tap a shift to change it.` : 'Every remaining shift meets the contract minimum. Tap a shift to change it.', `${seg('week', U.week, [[0, 'This week'], [1, 'Next week']])}${g.length ? btn('Fill the gaps', 'fill', '', 'p') : ''}`)}
  <div class="card scroll" tabindex="0" aria-label="Weekly roster"><table class="ros"><thead><tr><th class="name">Name</th>${days.map(d => `<th class="${iso(d) === T0 ? 'today' : ''}">${new Date(d).toLocaleDateString('en-IN', { weekday: 'short' })} ${new Date(d).getDate()}</th>`).join('')}</tr></thead><tbody>${team.map(s => `<tr><th class="name" scope="row">${h(s.name)}</th>${days.map((d, i) => { const c = shiftOf(S, s, d); return `<td><button class="${c}" id="s${s.id}${i}" data-a="shift" data-v="${s.id}|${d}" aria-label="${h(s.name)}, ${day(d)}, ${SHIFTS[c][0]}">${SHIFTS[c][0]}</button></td>`; }).join('')}</tr>`).join('')}</tbody>
  <tfoot>${['M', 'A', 'N'].map(c => `<tr><th class="name" scope="row">${SHIFTS[c][0]}, needs ${airport().min[c]}</th>${days.map(d => { const n = team.filter(s => shiftOf(S, s, d) === c).length, bad = n < airport().min[c]; return `<td class="${bad ? 'bad' : ''}">${bad ? `<b>${n}, short ${airport().min[c] - n}</b>` : n}</td>`; }).join('')}</tr>`).join('')}</tfoot></table></div>
  ${breach.length ? `<div class="card pad" style="margin-top:14px"><h2>Rest rules to fix</h2>${breach.map(b => `<p class="bad" style="margin-top:6px">${h(b)}</p>`).join('')}</div>` : ''}
  <p class="note">Morning ${SHIFTS.M[1]}, afternoon ${SHIFTS.A[1]}, night ${SHIFTS.N[1]}.</p></div>`;
};
const soon = d => { const n = Math.round((new Date(d + 'T12:00') - Date.now()) / DAY); return n < 0 ? `<b class="bad">Ended ${dfull(d)}</b>` : n <= 30 ? `<b class="acc">${dfull(d)}, in ${n} days</b>` : dfull(d); };
const needs = s => [s.pass, s.train].some(d => new Date(d + 'T12:00') - Date.now() < 30 * DAY) || !s.police;
V['control-team'] = () => {
  const l = here('staff').filter(s => hit(s.name, s.langs.join(' '), s.skills.join(' ')) && (U.cat === 'all' || needs(s))), n = here('staff').filter(needs).length;
  return `<div class="page">${head('Team', `${here('staff').length} people at ${airport().name}. ${n} need a document or training renewed.`)}<div class="bar">${search('tm-find', 'Search name, language or skill')}${seg('cat', U.cat, [['all', 'Everyone'], ['needs', `Needs action (${n})`]])}</div>
  <div class="card scroll"><table class="stk"><thead><tr><th>Name</th><th>Duty</th><th>Entry pass until</th><th>Training due</th><th>Police check</th><th></th></tr></thead><tbody>${l.map(s => `<tr><td data-l="Name"><span><b>${h(s.name)}</b><br><span class="s dim">${h(s.langs.join(', '))}</span></span></td><td data-l="Duty">${s.duty ? (busy(S, s) ? 'Helping' : 'Free') : 'Off duty'}</td><td data-l="Entry pass until"><span>${soon(s.pass)}</span></td><td data-l="Training due"><span>${soon(s.train)}</span></td><td data-l="Police check">${s.police ? 'Verified' : '<b class="bad">Pending</b>'}</td><td data-l="">${btn('Open', 'who', s.id)}</td></tr>`).join('')}</tbody></table>${l.length ? '' : empty('No one matches', 'Try another name, language or skill.')}</div></div>`;
};
V['control-feedback'] = () => {
  const l = here('complaints').filter(c => U.cat !== 'needs' || c.status === 'open').sort((a, b) => (a.status > b.status) - (a.status < b.status) || b.t - a.t);
  return `<div class="page narrow">${head('Feedback', 'Reply to close a message. Ratings of 1 or 2 arrive here as complaints.', seg('cat', U.cat, [['all', 'All'], ['needs', 'Open']]))}<div class="card list">${l.map(c => `<article><div class="row sp"><h2>${h(c.kind)} from ${h(c.name)}</h2><span class="meta">${when(c.t)}</span></div><p style="margin:6px 0 10px">${h(c.text)}</p>${c.msgs.map(m => `<p class="s" style="background:var(--okt);border-radius:8px;padding:10px 12px;margin-bottom:8px"><b>${h(m.who)}, ${when(m.t)}</b><br>${h(m.text)}</p>`).join('')}${c.status === 'open' ? btn('Reply and close', 'reply', c.id, 'p') : `<span class="ok s">Closed in ${Math.max(1, Math.round((c.done - c.t) / HOUR))} h</span>`}</article>`).join('') || empty('No open messages', 'Every message has had a reply.')}</div></div>`;
};
const matches = x => here('lost').filter(y => y.side !== x.side && y.cat === x.cat && !['returned'].includes(y.status) && Math.abs(y.t - x.t) < 3 * DAY);
V['control-lost'] = () => {
  const l = here('lost').filter(x => hit(x.item, x.cat, ZONES[x.zone].n, x.id) && (U.cat === 'all' || x.side === U.cat)).sort((a, b) => b.t - a.t), st = { held: 'Held at desk', searching: 'Looking for it', returned: 'Returned' };
  return `<div class="page">${head('Lost items', 'Lost reports and items handed in. Same kind within three days shows as a possible match.', btn('Add found item', 'foundform', '', 'p'))}<div class="bar">${search('ls-find', 'Search item or place')}${seg('cat', U.cat, [['all', 'All'], ['found', 'Found'], ['lost', 'Lost']])}</div>
  <div class="card scroll"><table class="stk"><thead><tr><th>Item</th><th>Type</th><th>Place</th><th>Reported</th><th>Status</th><th></th></tr></thead><tbody>${l.map(x => { const m = x.status !== 'returned' && matches(x)[0]; return `<tr><td data-l="Item"><span><b>${h(x.item)}</b>${m ? `<br><b class="s acc">Possible match with ${m.id}</b>` : ''}</span></td><td data-l="Type">${x.side === 'found' ? 'Found' : 'Lost'}</td><td data-l="Place">${ZONES[x.zone].n}</td><td data-l="Reported"><span>${when(x.t)}<br><span class="s dim">${h(x.by)}</span></span></td><td data-l="Status">${st[x.status]}</td><td data-l="">${x.status === 'returned' ? '' : btn('Return to owner', 'return', x.id)}</td></tr>`; }).join('')}</tbody></table>${l.length ? '' : empty('No items match', 'Try another word or clear the filter.')}</div></div>`;
};
const GOALS = { ontime: ['Reached within target', '%', 'Share of requests where a helper arrived in time'], csat: ['Passenger rating', ' of 5', 'Average of all ratings'], coverage: ['Shifts fully staffed', '%', 'Against the contract minimum'], resolved: ['Complaints closed in 24 hours', '%', 'Share answered and closed within a day'] };
V['control-targets'] = () => `<div class="page narrow">${head('Contract targets', 'Set these to match your tender. The AAI view and every countdown use them straight away.')}<form class="card pad" data-f="targets"><h2 style="margin-bottom:12px">Service levels</h2><div class="two">${Object.entries(GOALS).map(([k, g]) => `<div><label for="g-${k}">${g[0]} (${k === 'csat' ? 'of 5' : '%'})</label><input class="f" id="g-${k}" type="number" step="0.1" min="1" max="${k === 'csat' ? 5 : 100}" required value="${S.targets[k]}"><div class="err"></div></div>`).join('')}</div>
  <h2 style="margin:12px 0">Minutes to reach a passenger</h2><div class="two">${Object.entries(SERVICES).map(([k, s]) => `<div><label for="m-${k}">${s.n}</label><input class="f" id="m-${k}" type="number" min="1" max="60" required value="${S.reach[k]}"><div class="err"></div></div>`).join('')}</div><button class="b p">Save targets</button></form>
  <div class="card pad" style="margin-top:16px"><h2>Sample data</h2><p class="dim" style="margin:4px 0 12px">Put back the original sample records and remove everything entered on this device.</p>${btn('Reset sample data', 'askreset')}</div></div>`;

/* ---------- AAI view ---------- */
const period = () => S.history[S.ap].slice(-U.range);
const avg = k => { const l = period(), w = l.reduce((a, d) => a + (k === 'ontime' || k === 'csat' ? d.assists : 1), 0); return l.reduce((a, d) => a + d[k] * (k === 'ontime' || k === 'csat' ? d.assists : 1), 0) / w; };
const shown = k => +avg(k).toFixed(1);
V.client = () => {
  const met = Object.keys(GOALS).filter(k => shown(k) >= S.targets[k]), l = period(), tot = l.reduce((a, d) => a + d.assists, 0), t = today().all, mix = Object.entries(SERVICES).map(([k, s]) => [s.n, t.filter(q => q.type === k).length]).sort((a, b) => b[1] - a[1]), top = Math.max(1, ...mix.map(x => x[1])), qs = QUERIES.map((q, i) => [q, S.tally[S.ap][i]]).sort((a, b) => b[1] - a[1]).slice(0, 6), low = l.filter(d => d.ontime < S.targets.ontime).length;
  return `<div class="page">${head(met.length === 4 ? 'All 4 service commitments met' : `${met.length} of 4 service commitments met`, `${airport().name}, ${dday(l[0].d)} to ${dday(l.at(-1).d)}. ${tot.toLocaleString('en-IN')} passengers assisted.`, `${seg('range', U.range, [[7, '7 days'], [14, '14 days'], [28, '28 days']])}${btn('Copy as CSV', 'csv')}`)}
  <div class="goals">${Object.entries(GOALS).map(([k, g]) => { const v = shown(k), ok = v >= S.targets[k]; return `<div class="${ok ? '' : 'miss'}"><b>${g[0]}</b><br><span class="num" data-up="${v}">${v.toFixed(1)}</span><span class="dim">${g[1]}</span><br><span class="s ${ok ? 'ok' : 'bad'}">${ok ? 'Meets' : 'Below'} the target of ${S.targets[k]}</span></div>`; }).join('')}</div>
  <div class="card pad chart"><h2>Requests reached within target, by day</h2><p class="s dim" style="margin:2px 0 8px">${low ? `${low} ${low > 1 ? 'days' : 'day'} below the ${S.targets.ontime}% target` : `Every day at or above the ${S.targets.ontime}% target`}</p><svg id="chart" role="img" aria-label="Daily share of requests reached within target"></svg></div>
  <div class="strip" style="margin-top:16px"><div class="card pad"><h2 style="margin-bottom:8px">Requests today</h2>${mix.map(([n, v]) => `<div class="hb"><span>${n}</span><span>${v ? `<i style="width:${100 * v / top}%"></i>` : ''}</span><b class="num">${v}</b></div>`).join('')}</div><div class="card pad"><h2 style="margin-bottom:8px">Most asked at the desk today</h2>${qs.map(([n, v]) => `<div class="hb"><span>${n}</span><span><i style="width:${100 * v / qs[0][1]}%"></i></span><b class="num">${v}</b></div>`).join('')}</div></div></div>`;
};
V['client-record'] = () => {
  const l = here('log').filter(x => hit(x.who, x.what, x.ref || '')), cut = l.slice(0, 60);
  return `<div class="page">${head('Activity record', 'Who did what, and when. Entries are added by the app as work happens and have no edit option.')}<div class="bar">${search('lg-find', 'Search a name, request ID or action')}</div><div class="card scroll"><table class="stk"><thead><tr><th>Time</th><th>Person</th><th>Action</th><th>Record</th></tr></thead><tbody>${cut.map(x => `<tr><td data-l="Time">${when(x.t)}</td><td data-l="Person">${h(x.who)}</td><td data-l="Action">${h(x.what)}</td><td data-l="Record">${h(x.ref || 'None')}</td></tr>`).join('')}</tbody></table>${l.length ? '' : empty('No entries match', 'Try another word.')}</div>${l.length > 60 ? `<p class="note">Showing the latest 60 of ${l.length}. Search to find older entries.</p>` : ''}</div>`;
};
function drawChart() {
  const el = $('#chart'); if (!el) return;
  const l = period(), W = el.clientWidth, H = 240, a = 40, b = 28, lo = Math.floor(Math.min(...l.map(d => d.ontime), S.targets.ontime) - 2), x = i => a + 14 + (W - a - 42) * i / (l.length - 1), y = v => 14 + (H - b - 14) * (100 - v) / (100 - lo), step = Math.ceil(l.length / Math.max(2, Math.floor(W / 86)));
  el.innerHTML = [100, Math.round((100 + lo) / 2), lo].map(v => `<path d="M${a} ${y(v)}H${W}" stroke="var(--line)"/><text x="0" y="${y(v) + 5}">${v}%</text>`).join('')
    + `<path d="M${a} ${y(S.targets.ontime)}H${W}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 5"/><text x="${a + 4}" y="${y(S.targets.ontime) + 18}">Target ${S.targets.ontime}%</text><path d="M${l.map((d, i) => `${x(i)} ${y(d.ontime)}`).join('L')}" fill="none" stroke="var(--arc2)" stroke-width="3" stroke-linejoin="round"/>`
    + l.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.ontime)}" r="5" fill="${d.ontime < S.targets.ontime ? 'var(--bad)' : 'var(--card)'}" stroke="${d.ontime < S.targets.ontime ? 'var(--bad)' : 'var(--arc2)'}" stroke-width="2.5"><title>${dday(d.d)}: ${d.ontime}% of ${d.assists}</title></circle>${i % step ? '' : `<text x="${x(i)}" y="${H - 4}" text-anchor="middle">${dday(d.d)}</text>`}`).join('');
}

/* ---------- drawing the page ---------- */
function paint() {
  const r = role(), nav = NAV[r], foc = document.activeElement?.id, sel = document.activeElement?.selectionStart, side = r !== 'passenger', tabs = nav.length > 5 ? nav.slice(0, 4) : nav;
  const lab = n => r === 'passenger' ? T(n[1]) : n[1], item = n => `<button data-a="go" data-v="${n[0]}" ${n[0] === route ? 'aria-current="page"' : ''}>${ic(n[2])}<span>${lab(n)}</span>${count(n[0]) ? `<span class="cnt">${count(n[0])}</span>` : ''}</button>`;
  document.documentElement.lang = r === 'passenger' ? S.lang : 'en';
  $('#app').innerHTML = `<header class="top"><button data-a="go" data-v="passenger" aria-label="Global, home">${logo}</button><nav class="roles" aria-label="View as">${ROLES.map(([k, n]) => `<button data-a="go" data-v="${k}" ${k === r ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</nav><div class="end">${r === 'passenger' ? `<button class="lg" data-a="lang">${S.lang === 'hi' ? 'English' : 'हिन्दी'}</button>` : ''}<select id="ap" data-c="ap" aria-label="Airport">${AIRPORTS.map(a => `<option value="${a.id}" ${a.id === S.ap ? 'selected' : ''}>${a.name}</option>`).join('')}</select></div></header>
  <div class="has-tabs ${side ? 'shell' : ''}">${side ? `<aside class="side"><nav aria-label="Pages">${nav.map(item).join('')}</nav></aside>` : ''}<div><main id="main" tabindex="-1">${V[route]()}</main><footer class="foot">Sample people, flights and figures. Records stay in this browser.</footer></div></div>
  <nav class="tabs" aria-label="Pages">${tabs.map(item).join('')}${nav.length > 5 ? `<button data-a="more" ${tabs.some(n => n[0] === route) ? '' : 'aria-current="page"'}>${ic('menu')}<span>More</span></button>` : ''}</nav>`;
  if (foc && document.getElementById(foc)) { const e = document.getElementById(foc); e.focus({ preventScroll: true }); if (sel != null) try { e.setSelectionRange(sel, sel); } catch {} }
  drawChart(); if ($('#chart')) sizer.observe($('#chart'));
}
const sizer = new ResizeObserver(drawChart);
let vt;
function render(move) {
  if (move && !calm && document.startViewTransition && !document.hidden) { vt?.skipTransition(); vt = document.startViewTransition(paint); vt.ready.catch(() => {}); vt.finished.catch(() => {}); } else paint();
}
function flip() { // departure board letters settle one by one
  if (calm) return;
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', cells = [...document.querySelectorAll('.flap i')].map((e, i) => ({ e, c: e.textContent, n: 4 + i % 14 + Math.floor(i / 14) * 2 }));
  const id = setInterval(() => { let live = 0; for (const x of cells) { if (x.n-- > 0) { live = 1; x.e.textContent = A[Math.floor(Math.random() * 36)]; } else x.e.textContent = x.c; } if (!live) clearInterval(id); }, 55);
}
function countUp() {
  if (calm) return; const els = [...document.querySelectorAll('[data-up]')], t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / 600), e = 1 - (1 - k) ** 3; els.forEach(x => x.textContent = (x.dataset.up * e).toFixed(1)); if (k < 1) requestAnimationFrame(f); }; if (els.length) requestAnimationFrame(f);
}
function go(r) { if (!V[r]) r = 'passenger'; route = r; U.q = ''; U.cat = 'all'; U.err = {}; U.week = 0; if (location.hash.slice(1) !== r) location.hash = r; render(); scrollTo(0, 0); if (r === 'passenger') flip(); if (r === 'client') countUp(); }
addEventListener('hashchange', () => { const r = location.hash.slice(1); if (r === 'main') return $('#main').focus(); if (r !== route) { shut(); go(r || 'passenger'); } });

/* ---------- sheet and messages ---------- */
const dlg = $('#sheet');
function sheet(title, body) { dlg.innerHTML = `<div class="sh"><h2 id="sheet-title">${title}</h2><button class="x" data-a="shut" aria-label="Close">${ic('x')}</button></div><div class="sb">${body}</div>`; if (!dlg.open) dlg.showModal(); }
function shut() { if (dlg.open) dlg.close(); }
dlg.addEventListener('click', e => { if (e.target === dlg) shut(); });
let tt; function say(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }
const note = (who, what, ref, x = {}) => S.log.unshift({ t: Date.now(), ap: S.ap, who, what, ref, ...x });
const done = (m, move = true) => { save(); shut(); render(move); if (m) say(m); };
function confirmBox(title, text, a, v, label) { sheet(title, `<p>${text}</p><div class="row"><button class="b" data-a="shut" autofocus>Keep it</button>${btn(label, a, v, 'red')}</div>`); }
function fail(id, m) { U.err[id] = m; const e = document.getElementById(id + '-e'); if (e) e.textContent = m; const f = document.getElementById(id); f?.setAttribute('aria-invalid', 'true'); f?.focus(); return false; }
const val = id => (document.getElementById(id)?.value || '').trim();

function newRequest(type, name, flight, zone, party, text, by) {
  const q = { id: 'R' + S.nextR++, ap: S.ap, type, name, flight, zone, status: 'new', note: text, party: +party || 1, pin: String(1000 + Math.floor(Math.random() * 9000)), t: { new: Date.now() } };
  S.requests.push(q); note(by || name, `Asked for ${SERVICES[type].n.toLowerCase()} at ${ZONES[zone].n}`, q.id); return q;
}
const clear = (...k) => k.forEach(x => { delete U.d[x]; delete U.err[x]; });
const lostForm = side => sheet(side === 'found' ? 'Hand in a found item' : T('Report a lost item'), `<form data-f="${side}" class="stack2">${field('l-item', 'Describe the item')}<div><label for="l-cat">Kind of item</label><select class="f" id="l-cat" data-d>${['Phone', 'Wallet', 'Bag', 'Glasses', 'Document', 'Other'].map(c => `<option ${U.d['l-cat'] === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>${zoneSel('l-zone', side === 'found' ? 'Where was it found?' : 'Where did you last have it?')}${side === 'lost' ? field('l-name', T('Your name'), 'autocomplete="name"') : ''}<button class="b p">${side === 'found' ? 'Save item' : 'Send report'}</button></form>`);

/* ---------- actions ---------- */
const A = {
  go: v => { shut(); go(v); }, shut,
  lang: () => { S.lang = S.lang === 'hi' ? 'en' : 'hi'; save(); render(); },
  more: () => sheet('More pages', NAV[role()].slice(4).map(n => `<button class="b w" style="justify-content:flex-start" data-a="go" data-v="${n[0]}">${ic(n[2])}${n[1]}</button>`).join('')),
  ask: v => { U.d['r-type'] = v; go('passenger-request'); }, type: v => { U.d['r-type'] = v; save(); render(); },
  star: v => { U.stars = +v; render(); },
  askcancel: id => confirmBox(`Cancel request ${id}?`, `Your ${SERVICES[req(id).type].n.toLowerCase()} request will be closed and no helper will come.`, 'cancel', id, 'Cancel request'),
  cancel: id => { const q = req(id); q.status = 'cancelled'; note(q.name, 'Cancelled the request', id); if (S.mine === id) S.mine = null; done('Request cancelled'); },
  feedback: () => sheet(T('Give feedback'), `<form data-f="feedback" class="stack2"><p class="dim">${T('Every message reaches the duty manager.')}</p><div><label for="f-kind">Type of message</label><select class="f" id="f-kind" data-d>${['Suggestion', 'Compliment', 'Complaint'].map(k => `<option ${U.d['f-kind'] === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>${field('f-name', T('Your name'), 'autocomplete="name"')}${area('f-text', 'Your message')}<button class="b p">Send message</button></form>`),
  lostform: () => lostForm('lost'), foundform: () => lostForm('found'),
  walkin: () => sheet('Add a walk-in request', `<form data-f="walkin" class="stack2"><div><label for="w-type">Service</label><select class="f" id="w-type" data-d>${Object.entries(SERVICES).map(([k, s]) => `<option value="${k}" ${U.d['w-type'] === k ? 'selected' : ''}>${s.n}</option>`).join('')}</select></div>${field('w-name', 'Passenger’s name')}${zoneSel('w-zone', 'Where are they?')}${area('w-note', 'Notes (optional)')}<button class="b p">Add request</button></form>`),
  req: id => {
    const q = req(id), r = rank(S, q), free = r.filter(x => !x.b), why = x => [x.b ? `Busy with ${x.b.id}` : 'Free', x.d < 1 ? 'already there' : x.d < 32 ? 'close by' : 'further away', x.skill ? `trained in ${SERVICES[q.type].skill.toLowerCase()}` : '', x.lang ? `speaks ${x.lang}` : ''].filter(Boolean).join(', ');
    sheet(`${SERVICES[q.type].n} for ${h(q.name)}`, `<div><p>${ZONES[q.zone].n}${q.flight ? `, flight ${h(q.flight)}` : ''}, ${q.party} ${q.party > 1 ? 'people' : 'person'}</p>${q.note ? `<p class="dim">${h(q.note)}</p>` : ''}<p class="s dim">${q.id}, asked at ${when(q.t.new)}</p>${q.status === 'new' || q.status === 'assigned' ? due(q) : ''}</div>
    ${q.status === 'new' || q.status === 'assigned' ? `<div class="card"><h3 style="padding:14px 16px">${q.status === 'new' ? 'Best helpers for this request' : `${h(person(q.staff).name)} is on the way. Change helper:`}</h3><div class="list" style="border-top:1px solid var(--line)">${r.filter(x => x.s.id !== q.staff).slice(0, 5).map((x, i) => `<div class="li"><span class="grow"><b>${h(x.s.name)}</b><br><span class="s dim">${why(x)}</span></span>${x.b ? '' : btn('Assign', 'assign', q.id + '|' + x.s.id, i === 0 && q.status === 'new' ? 'p' : '')}</div>`).join('') || '<div>No one with a valid pass is on duty.</div>'}</div></div>${free.length ? '' : '<p class="bad">Everyone on duty is busy. Check in more staff or wait for a helper to finish.</p>'}<div>${btn('Cancel request', 'askcancel', q.id)}</div>`
      : `<ol class="steps">${[['Asked', q.t.new], ['Assigned to ' + h(person(q.staff)?.name), q.t.assigned], ['Reached the passenger', q.t.helping], ['Finished', q.t.done]].map(([t, x]) => `<li class="${x ? 'on' : ''}">${ic(x ? 'ok' : 'dot')}<span class="grow">${t}</span><span class="s">${x ? when(x) : ''}</span></li>`).join('')}</ol>${q.rating ? `<p>Rated ${q.rating} of 5</p>` : ''}`}`);
  },
  assign: v => {
    const [id, sid] = v.split('|'), q = req(id), s = person(sid);
    if (!q || !['new', 'assigned'].includes(q.status) || busy(S, s)) return done('That changed a moment ago. The list is up to date now.');
    q.staff = sid; q.status = 'assigned'; q.t.assigned = Date.now(); note(role() === 'staff' ? s.name : 'Control room', role() === 'staff' ? 'Took the request' : `Assigned ${s.name}`, id); done(`${s.name} is on the way`);
  },
  finish: id => { const q = req(id); q.status = 'done'; q.t.done = Date.now(); note(person(q.staff).name, 'Finished the request', id); done('Request finished'); },
  alert: () => { const s = person(S.me); note(s.name, `Called the control room from ${ZONES[s.zone].n}`, '', { alert: 1, at: ZONES[s.zone].n }); done('The control room can see your call'); },
  seen: t => { const l = S.log.find(x => x.alert && String(x.t) === t); l.seen = 1; note('Control room', `Handled the call from ${l.who}`); done('Marked as handled'); },
  checkout: () => { const s = person(S.me); if (busy(S, s)) return say('Finish your current request before ending your shift'); s.duty = false; s.checks = []; note(s.name, 'Ended the shift'); done('Shift ended'); },
  tap: v => { S.tally[S.ap][v]++; U.last = +v; save(); render(); }, untap: () => { S.tally[S.ap][U.last]--; U.last = null; save(); render(); },
  week: v => { U.week = +v; render(); }, cat: v => { U.cat = v; render(); }, range: v => { U.range = +v; render(); countUp(); },
  shift: v => { const [id, d] = v.split('|'), s = person(id), o = ['M', 'A', 'N', 'O', 'L'], c = o[(o.indexOf(shiftOf(S, s, +d)) + 1) % 5]; S.roster[`${id}|${iso(+d)}`] = c; note('Control room', `Set ${s.name} to ${SHIFTS[c][0].toLowerCase()} on ${day(+d)}`, 'Roster'); save(); render(); },
  fill: () => { const c = fillGaps(S, airport(), monday()), n = gapList().length; c.forEach(x => note('Control room', `Roster change, ${x}`, 'Roster')); save(); render(true); sheet(n ? `${n} ${n > 1 ? 'shifts are' : 'shift is'} still short` : 'Every shift is covered', `<p>${n ? 'No one else can be moved without breaking a rest rule or the weekly off. ' : ''}${c.length} ${c.length === 1 ? 'change' : 'changes'} made, keeping each person’s weekly off and rest after a night shift.</p><ul>${c.map(x => `<li>${h(x)}</li>`).join('')}</ul>`); },
  who: id => { const s = person(id), n = S.requests.filter(q => q.staff === id && q.status === 'done'); sheet(h(s.name), `<p>${s.duty ? `On duty since ${when(s.since)}, last at ${ZONES[s.zone].n}` : 'Off duty'}</p><div><b>Languages</b><p>${h(s.langs.join(', '))}</p></div><div><b>Trained in</b><p>${h(s.skills.join(', '))}</p></div><div><b>Finished today</b><p>${n.length}</p></div><form data-f="docs" class="stack2"><input type="hidden" id="doc-id" value="${id}"><div><label for="doc-pass">Entry pass valid until</label><input class="f" type="date" id="doc-pass" value="${s.pass}" required></div><div><label for="doc-train">Training refresher due</label><input class="f" type="date" id="doc-train" value="${s.train}" required></div><label class="tick"><input type="checkbox" id="doc-police" ${s.police ? 'checked' : ''}>Police check verified</label><button class="b p">Save documents</button></form>`); },
  reply: id => { const c = S.complaints.find(x => x.id === id); sheet(`Reply to ${h(c.name)}`, `<form data-f="reply"><p class="dim" style="margin-bottom:14px">${h(c.text)}</p><input type="hidden" id="c-id" value="${id}">${area('c-text', 'Your reply')}<button class="b p">Send reply and close</button></form>`); },
  return: id => { const x = S.lost.find(y => y.id === id); sheet(`Return “${h(x.item)}”`, `<form data-f="return" class="stack2"><p>Check a photo ID before you hand it over.</p><input type="hidden" id="x-id" value="${id}">${field('x-name', 'Name on the photo ID')}<button class="b p">Record return</button></form>`); },
  askreset: () => confirmBox('Reset the sample data?', 'Every request, reply and roster change made on this device will be removed.', 'reset', '', 'Reset sample data'),
  reset: () => { S = seedState(); U.d = {}; done('Sample data restored'); },
  csv: async () => { const t = ['Date,Passengers assisted,Reached within target %,Rating of 5,Shifts staffed %,Complaints closed in 24 h %', ...period().map(d => [d.d, d.assists, d.ontime, d.csat, d.coverage, d.resolved].join(','))].join('\n'); try { await navigator.clipboard.writeText(t); say('Copied. Paste it into Excel or Sheets.'); } catch { sheet('Copy these figures', `<label for="csvt">Select all, then copy</label><textarea class="f" id="csvt" readonly style="min-height:320px">${t}</textarea>`); } },
};
const F = {
  request: () => { const n = val('r-name'); if (!n) return fail('r-name', T('Enter a name so our helper can find you.')); S.mine = newRequest(U.d['r-type'] || 'wheel', n, val('r-flight').toUpperCase(), val('r-zone'), val('r-party'), val('r-note')).id; U.stars = 0; clear('r-name', 'r-flight', 'r-note', 'r-type', 'r-party', 'r-zone'); save(); go('passenger-track'); },
  walkin: () => { const n = val('w-name'); if (!n) return fail('w-name', 'Enter the passenger’s name.'); const q = newRequest(val('w-type'), n, '', val('w-zone'), 1, val('w-note'), 'Control room'); clear('w-name', 'w-note', 'w-type', 'w-zone'); save(); render(true); A.req(q.id); },
  rate: () => { const q = req(S.mine); if (!U.stars || !q) return; q.rating = U.stars; const c = val('rate-note'); note(q.name, `Rated the service ${U.stars} of 5`, q.id); if (U.stars <= 2 || c) S.complaints.unshift({ id: 'C' + S.nextC++, ap: q.ap, name: q.name, kind: U.stars <= 2 ? 'Complaint' : 'Comment', text: c || `Rated ${U.stars} of 5 with no comment.`, t: Date.now(), status: 'open', req: q.id, msgs: [] }); clear('rate-note'); U.stars = 0; done(); },
  feedback: () => { const n = val('f-name'), t = val('f-text'); if (!n) return fail('f-name', 'Enter your name so we can reply.'); if (!t) return fail('f-text', 'Write a few words first.'); S.complaints.unshift({ id: 'C' + S.nextC++, ap: S.ap, name: n, kind: val('f-kind'), text: t, t: Date.now(), status: 'open', msgs: [] }); note(n, `Sent a ${val('f-kind').toLowerCase()}`, 'C' + (S.nextC - 1)); clear('f-name', 'f-text', 'f-kind'); done('Thank you. The duty manager has your message.'); },
  checkin: () => { if (val('code') !== '2580') return fail('code', 'That code does not match. Look at the card on the help desk.'); const s = person(S.me); s.duty = true; s.since = Date.now(); s.zone = 'desk'; note(s.name, 'Checked in at the help desk'); clear('code'); done('You are on duty'); },
  pin: () => { const q = busy(S, person(S.me)); if (!q) return done(); if (val('pin') !== q.pin) return fail('pin', 'That PIN does not match. Ask the passenger to read it again.'); q.status = 'helping'; q.t.helping = Date.now(); person(S.me).zone = q.zone; note(person(S.me).name, 'Reached the passenger, PIN matched', q.id); clear('pin'); done('PIN matched'); },
  lost: () => item('lost'), found: () => item('found'),
  reply: () => { const t = val('c-text'); if (!t) return fail('c-text', 'Write a reply first.'); const c = S.complaints.find(x => x.id === val('c-id')); c.msgs.push({ who: 'Duty manager', t: Date.now(), text: t }); c.status = 'resolved'; c.done = Date.now(); note('Duty manager', `Replied to ${c.name} and closed the message`, c.id); clear('c-text'); done('Reply saved and message closed'); },
  return: () => { const n = val('x-name'); if (!n) return fail('x-name', 'Enter the name shown on the ID.'); const x = S.lost.find(y => y.id === val('x-id')); const m = matches(x)[0]; x.status = 'returned'; note('Control room', `Returned “${x.item}” to ${n}`, x.id); clear('x-name'); done(m ? `Return recorded. Check whether ${m.id} can be closed too.` : 'Return recorded'); },
  docs: () => { const s = person(val('doc-id')); s.pass = val('doc-pass'); s.train = val('doc-train'); s.police = $('#doc-police').checked; note('Control room', `Updated documents for ${s.name}`, 'Team'); done('Documents saved'); },
  targets: () => { for (const k in S.targets) S.targets[k] = +val('g-' + k); for (const k in S.reach) S.reach[k] = +val('m-' + k); note('Control room', 'Changed the contract targets', 'Targets'); done('Targets saved', false); },
};
function item(side) { const t = val('l-item'), n = side === 'lost' ? val('l-name') : person(S.me)?.name; if (!t) return fail('l-item', 'Describe the item, such as its colour or brand.'); if (!n) return fail('l-name', 'Enter your name so we can reach you.'); const x = { id: 'L' + S.nextL++, ap: S.ap, side, item: t, cat: val('l-cat'), zone: val('l-zone'), t: Date.now(), status: side === 'lost' ? 'searching' : 'held', by: n }; S.lost.unshift(x); note(n, `${side === 'lost' ? 'Reported lost' : 'Handed in'}: ${t}`, x.id); clear('l-item', 'l-name', 'l-cat', 'l-zone'); const m = matches(x)[0]; done(m ? `Saved as ${x.id}. Possible match: ${m.id}.` : `Saved as ${x.id}`); }

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && b.type !== 'radio') A[b.dataset.a](b.dataset.v); });
document.addEventListener('submit', e => { e.preventDefault(); F[e.target.dataset.f]?.(); });
document.addEventListener('input', e => { const t = e.target; if (t.dataset.d != null) { U.d[t.id] = t.value; const er = document.getElementById(t.id + '-e'); if (er) er.textContent = ''; delete U.err[t.id]; t.removeAttribute('aria-invalid'); save(); } if (t.dataset.find != null) { U.q = t.value; paint(); } });
document.addEventListener('change', e => { const t = e.target, c = t.dataset.c; if (t.type === 'radio' && t.dataset.a) return A[t.dataset.a](t.value);
  if (c === 'ap') { S.ap = t.value; S.me = here('staff')[0].id; save(); go(route); }
  if (c === 'me') { S.me = t.value; save(); render(); }
  if (c === 'check') { const s = person(S.me), i = +t.value; s.checks = t.checked ? [...s.checks, i] : s.checks.filter(x => x !== i); save(); render(); } });
setInterval(() => document.querySelectorAll('[data-due]').forEach(e => { e.textContent = dueText(+e.dataset.due); if (e.classList.contains('due')) e.classList.toggle('over', +e.dataset.due < Date.now()); }), 1000);

/* ---------- opening: the plane draws the logo arc ---------- */
function splash() {
  const el = $('#splash'); let seen; try { seen = sessionStorage.getItem('mihy-in'); sessionStorage.setItem('mihy-in', '1'); } catch {}
  if (calm || seen) return el.remove();
  el.innerHTML = `<svg viewBox="40 0 1820 780"><defs><linearGradient id="sg"><stop stop-color="#f58a1f"/><stop offset="1" stop-color="#e2571e"/></linearGradient><clipPath id="sc"><rect id="sr" x="0" y="0" width="0" height="460"/></clipPath></defs><path d="${LOGO.arc}" fill="url(#sg)" clip-path="url(#sc)"/>${LOGO.letters.map((d, i) => `<path class="lt" style="animation-delay:${500 + i * 90}ms" d="${d}" fill="#3a3838" fill-rule="evenodd"/>`).join('')}<path id="sp" d="M85 384Q940-140 1800 384" fill="none"/><g id="sj"><g transform="translate(-150 -36)">${PLANE}</g></g></svg>`;
  el.classList.add('on');
  const p = $('#sp'), L = p.getTotalLength(), t0 = performance.now(), end = () => { el.classList.add('off'); setTimeout(() => el.remove(), 320); };
  const f = t => { const k = Math.min(1, (t - t0) / 1300), a = p.getPointAtLength(L * k), b = p.getPointAtLength(Math.min(L, L * k + 2)), c = p.getPointAtLength(Math.max(0, L * k - 2)); $('#sr')?.setAttribute('width', a.x); $('#sj')?.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${Math.atan2(b.y - c.y, b.x - c.x) * 57.3})`); if (k > .9) $('#sj')?.setAttribute('opacity', (1 - k) * 10); if (k < 1 && el.isConnected) requestAnimationFrame(f); };
  requestAnimationFrame(f); setTimeout(end, 1900); el.addEventListener('click', end);
}
const start = d => { S = load() || d?.S || seedState(); if (d?.d) U.d = d.d; route = V[location.hash.slice(1)] ? location.hash.slice(1) : 'passenger'; splash(); go(route); };
window.claude?.hot?.snapshot?.(() => ({ S, d: U.d }));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
if (navigator.serviceWorker && /^https?:$/.test(location.protocol) && self === top) navigator.serviceWorker.register('sw.js').catch(() => {});
}
