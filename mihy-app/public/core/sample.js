// A believable day for the preview. Everything here is invented: people, guests, numbers and airports.
// The same date always gives the same data, and "today" always looks alive.
import { MIN, HOUR, DAY, iso, at, addDays, addMonths, monthOf, monday, range, clock, monthName, day, dow } from './time.js';
import { COLLECTIONS, SETUP, SERVICES, ZONES, QUERIES, KYC, DOC_TYPES, LANGS } from './reference.js';
import * as R from './rules.js';

const seed = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };
const pick = (r, a) => a[Math.floor(r() * a.length)];

export const AIRPORTS = [
  ['CJB', 'Coimbatore', 'Tamil Nadu', 11.0300, 77.0434, 'live', [4, 4, 2]], ['IXM', 'Madurai', 'Tamil Nadu', 9.8345, 78.0934, 'live', [4, 4, 2]], ['VGA', 'Vijayawada', 'Andhra Pradesh', 16.5304, 80.7968, 'live', [4, 4, 2]],
  ['PAT', 'Patna', 'Bihar', 25.5913, 85.0880, 'live', [4, 4, 2]], ['IDR', 'Indore', 'Madhya Pradesh', 22.7218, 75.8011, 'live', [4, 4, 2]],
  ['TRZ', 'Tiruchirappalli', 'Tamil Nadu', 10.7654, 78.7097, 'starting', [4, 4, 2]], ['RJA', 'Rajahmundry', 'Andhra Pradesh', 17.1104, 81.8182, 'starting', [3, 3, 0]], ['BHO', 'Bhopal', 'Madhya Pradesh', 23.2875, 77.3374, 'starting', [4, 4, 2]],
  ['IXR', 'Ranchi', 'Jharkhand', 23.3143, 85.3217, 'starting', [4, 4, 2]], ['UDR', 'Udaipur', 'Rajasthan', 24.6177, 73.8961, 'starting', [3, 3, 0]],
];
const PEOPLE = {
  CJB: ['Tamil', 'Revathi Anand|Karthik Selvam|Priya Raman|Anitha Murugan|Senthil Kumaran|Divya Natarajan|Vignesh Rajan|Kavitha Mani|Gokul Krishnan|Harish Babu|Meena Sundaram|Surya Dharan|Nandhini Velu|Dinesh Karuppan|Fathima Beevi'],
  IXM: ['Tamil', 'Janani Ravi|Bala Murali|Nithya Shankar|Muthu Vel|Prabhu Doss|Saranya Kannan|Ashwin Raj|Deepa Lingam|Manoj Pandian|Rohini Velan|Sathish Nathan|Yamini Guru|Kalai Arasi|Jothi Basu'],
  VGA: ['Telugu', 'Sravani Ponnada|Ravi Teja Kolli|Naveen Gali|Bhavya Vemula|Kiran Nalluri|Swathi Adapa|Harika Boddu|Praveen Tata|Mounika Regalla|Charan Dasari|Anusha Kosuri|Vamsi Mekala|Lalitha Pilli|Suresh Bandaru'],
  PAT: ['Bhojpuri', 'Neha Jha|Amit Paswan|Sunita Kumari|Rakesh Ojha|Pooja Singh|Vikash Mahto|Sanjay Prasad|Khushboo Rani|Irfan Alam|Ritu Sinha|Deepak Yadav|Anjali Mishra|Suraj Thakur|Nikhat Parveen|Abhishek Raj'],
  IDR: ['Marathi', 'Kavita Malviya|Rohit Solanki|Ankit Chouhan|Shreya Joshi|Mahesh Patidar|Nisha Verma|Gaurav Sisodia|Pallavi Dubey|Imran Qureshi|Sakshi Bhargava|Lokesh Rathore|Tanvi Shukla|Hemant Parmar|Aarti Kushwaha'],
};
const JOINERS = [['TRZ', 'Ilakkiya Senthamarai', 2], ['TRZ', 'Naveen Rajkumar', 3], ['RJA', 'Durga Bhavani Inti', 1], ['BHO', 'Farhan Siddiqui', 4], ['IXR', 'Shalini Toppo', 5], ['CJB', 'Mohana Priyan', 5]];
const GUESTS = [
  ['Justice Malini Subbaiah (Retd.)', 'High Court judge (retired)', '', 'Idli and coconut chutney, no onion', 'Filter coffee, no sugar', 'Prefers the lift to stairs. Travels with one attendant.'],
  ['Shri Devendra Rathi', 'Chairperson', 'Textile Exporters Forum', 'Light vegetarian snacks', 'Green tea', 'Likes to be met at the kerb. Keeps calls short on arrival.'],
  ['Dr. Ayesha Farooqui', 'Vice Chancellor', 'Southern Technical University', 'Fruit plate', 'Warm water with lemon', 'Needs a quiet seat for calls'],
  ['Smt. Vasundhara Iyengar', 'Classical vocalist', '', 'No cold food', 'Ginger tea', 'Two instrument cases, hand carried'],
  ['Shri Baldev Chhabra', 'Member, State Planning Board', '', 'No preference recorded', 'Black coffee', ''],
  ['Ms. Tara Lingdoh', 'Head of Mission', 'Coastal Friendship Council', 'Vegan', 'Coconut water', 'Speaks English and French'],
  ['Shri Omkar Deshpande', 'Managing Director', 'Vindhya Foods', 'Poha or upma', 'Masala chai', 'Wheelchair for his mother when she travels with him'],
  ['Dr. Leela Koshy', 'Chief surgeon', 'Meridian Hospital', 'Sandwich, no mayonnaise', 'Black tea', ''],
];
const PRAISE = ['stayed with my mother until boarding. Very kind.', 'found my charger bag within minutes. Thank you.', 'helped us through security with two children and never rushed us.', 'spoke to my father in his own language. He was so relaxed.', 'walked with me all the way to the gate. Excellent service.'];
const GRIPES = [['Waiting time', 'Waited 20 minutes for a wheelchair at the entrance.'], ['Wrong information', 'I was sent to gate 2 but the flight was from gate 4.'], ['Staff behaviour', 'The person at the desk was on the phone and did not look up.'], ['Language', 'Nobody at the desk could speak Telugu at night.'], ['Wheelchair service', 'The wheelchair footrest was broken and nobody had a spare.'], ['Waiting time', 'Long queue at the help desk during the evening rush.']];

export function sample(now = Date.now(), keep = {}) {
  const S = Object.fromEntries(COLLECTIONS.map(c => [c, {}])), today = iso(now), put = (c, d) => (S[c][d.id] = d), main = structuredClone(SETUP);
  put('setup', { ...main, sample: true }); put('setup', { id: 'seq', checked: today, R: 9000, C: 9000, I: 900, L: 900, LV: 9000, V: 9000, G: 90, D: 9000, E: 9000, T: 90, O: 90, K: 90, log: 500000, note: 500000 });
  for (const [id, name, state, lat, lng, status, m] of AIRPORTS) put('airports', { id, name, state, lat, lng, radius: 1500, status, min: { M: m[0], A: m[1], N: m[2] }, pt: { above: 0, amount: 0 } });
  const lives = R.live(S), from = addMonths(monthOf(today), -2) + '-01', at5 = d => at(d, '10:00');
  let n = 1000, notes = 0, logs = 0;
  const log = (t, ap, who, role, area, what, ref) => put('log', { id: `n${String(++logs).padStart(8, '0')}`, t, ap, who, role, area, what, ref: ref || null });
  const note = (t, to, text, link, tone = '') => t <= now && put('notices', { id: `m${String(++notes).padStart(8, '0')}`, t, ap: to.ap || null, role: to.role || null, emp: to.emp || null, text, link, tone });

  /* people */
  for (const a of lives) {
    const [tongue, names] = PEOPLE[a.id], r = seed(a.id + 'people');
    names.split('|').forEach((name, i, l) => {
      const k = i - 1, sh = i === 0 ? 'G' : k < 5 ? 'M' : k < 10 ? 'A' : 'N', id = `E${++n}`, boss = i === 0, basic = boss ? 21000 : 13500 + Math.round(r() * 4) * 500, joined = addDays('2024-04-01', Math.floor(r() * 620));
      const skills = boss ? ['VIP protocol', 'Assisted travel', 'First aid'] : [['Wheelchair handling', 'Assisted travel'], ['Assisted travel', 'Interpretation'], ['Assisted travel', 'First aid'], ['Wheelchair handling', 'VIP protocol']][i % 4];
      put('staff', { id, ap: a.id, name, job: boss ? 'Station supervisor' : i % 7 === 3 ? 'Senior associate' : 'MIHY associate', phone: `+91 00000 0${n}`, email: `${name.toLowerCase().replace(/ /g, '.')}@example.com`, dob: addDays('1994-01-15', Math.floor(r() * 3000)), gender: '', address: `Sample street, ${a.name}`, nominee: 'On file', joined,
        langs: [...new Set([tongue, 'English', i % 2 ? 'Hindi' : 'Hindi', ...(i % 5 === 2 ? [pick(r, ['Malayalam', 'Kannada', 'Bengali', 'Urdu'])] : [])])], skills, shift: sh, off: boss ? 0 : (i + 1) % 7, zone: ['desk', 'chk', 'hall', 'ent', 'sec', 'g2', 'ext', 'bag'][i % 8], status: 'active',
        pass: addDays(today, i === 4 ? 19 : i === 9 && a.id === 'IDR' ? -3 : 90 + Math.floor(r() * 600)), train: addDays(today, i === 7 ? 12 : 60 + Math.floor(r() * 300)), pay: { basic, hra: Math.round(basic * .3), allow: boss ? 3500 : 1500 }, pan: `ABCPX${n}F`, aadhaar: String(1000 + Math.floor(r() * 8999)), bank: { acc: `0000${n}0000`, ifsc: 'SAMP0000001', name: 'Sample Bank' }, uan: `10000000${n}`, esi: `310000${n}`, pfno: `TNSAMPLE${n}`, agreed: at5(joined),
        kyc: Object.fromEntries(Object.keys(KYC).map(x => [x, { s: x === 'police' && i === 6 && a.id !== 'CJB' ? 'sent' : 'verified', ref: x === 'police' ? `PV-${n}` : '', t: at5(addDays(joined, 20)), by: 'HR team' }])) });
    });
  }
  const FAR = Object.fromEntries(['form', 'kyc', 'pf', 'uan', 'esi', 'pass'].map((k, i) => [k, i]));
  JOINERS.forEach(([ap, name, step], i) => {
    const id = `E${8000 + i}`, t = at5(addDays(today, -10 + i)), did = k => FAR[k] < step, steps = {}; for (const k in FAR) if (did(k)) steps[k] = t + FAR[k] * DAY;
    put('staff', { id, ap, name, job: 'MIHY associate', phone: `+91 00000 0${8000 + i}`, email: `${name.toLowerCase().replace(/ /g, '.')}@example.com`, dob: '1999-06-12', gender: '', address: `Sample street, ${S.airports[ap].name}`, nominee: 'On file', joined: addDays(today, 6 + i), langs: ['Hindi', 'English'], skills: ['Assisted travel'], shift: null, off: null, zone: 'desk', status: 'joining', pass: null, train: null, pay: { basic: 14000, hra: 4200, allow: 1500 }, pan: `ABCPX${8000 + i}F`, aadhaar: '0000', bank: { acc: `0000${8000 + i}0000`, ifsc: 'SAMP0000001', name: 'Sample Bank' },
      uan: did('uan') ? `10000000${8000 + i}` : null, esi: did('esi') ? `310000${8000 + i}` : null, pfno: did('pf') ? `TNSAMPLE${8000 + i}` : null, agreed: t, kyc: Object.fromEntries(Object.keys(KYC).map((k, j) => [k, { s: did('kyc') ? 'verified' : j < 2 ? 'verified' : j === 2 ? 'received' : j === 3 && i ? 'sent' : 'none', ref: k === 'police' ? `PV-${8000 + i}` : '', t }])), steps });
  });

  /* logins, one for each kind of user */
  const demo = S.staff.E1002, boss = S.staff.E1001, home = 'CJB';
  for (const u of [{ id: 'employee', name: demo.name, role: 'staff', ap: home, emp: demo.id }, { id: 'supervisor', name: boss.name, role: 'supervisor', ap: home, emp: boss.id }, { id: 'hr', name: 'Farida Sultana', role: 'hr', ap: null, emp: null }, { id: 'management', name: 'Arvind Menon', role: 'management', ap: null, emp: null }, { id: 'client', name: 'Terminal Manager, Coimbatore', role: 'client', ap: home, emp: null }]) put('users', { ...u, since: at5('2026-04-01') });

  /* leave, then roster changes that follow from it */
  const leave = (emp, kind, a, len, status, why, t) => { const s = S.staff[emp], to = addDays(a, len - 1), days = R.leaveDays(S, s, a, to) || 1, l = put('leaves', { id: `LV${++n}`, emp, ap: s.ap, kind, from: a, to, days, why, status, t: t || at5(addDays(a, -6)), ...(status === 'waiting' ? {} : { by: 'Supervisor', done: at5(addDays(a, -5)), note: status === 'refused' ? 'Too many people away that week.' : '' }) }); if (status === 'approved') for (const d of range(a, to)) if (R.shift(S, s, d).c !== 'O') put('roster', { id: `${emp}|${d}`, emp, ap: s.ap, date: d, c: 'L', kind }); return l; };
  const crewOf = Object.fromEntries(lives.map(a => [a.id, R.crew(S, a.id)]));
  for (const a of lives) { const r = seed(a.id + 'leave'), c = crewOf[a.id]; for (let i = 0; i < 9; i++) { const s = c[1 + Math.floor(r() * (c.length - 1))], d = addDays(from, Math.floor(r() * 70)); if (d < addDays(today, -2) && s.id !== demo.id) leave(s.id, pick(r, ['CL', 'SL', 'EL', 'CL']), d, 1 + Math.floor(r() * 3), 'approved', pick(r, ['Family function', 'Fever', 'Travel to home town', 'Personal work'])); } leave(c[8].id, 'CL', addDays(today, -1), 3, 'approved', 'Family function'); }
  leave(demo.id, 'CL', addDays(today, -40), 2, 'approved', 'Sister’s wedding'); leave(demo.id, 'SL', addDays(today, -17), 1, 'approved', 'Fever');
  const wk = addDays(monday(today), 7); leave('E1004', 'EL', addDays(wk, 1), 3, 'waiting', 'Travel to home town', now - 5 * HOUR); leave('E1007', 'CL', addDays(today, 3), 1, 'waiting', 'Bank work', now - 2 * HOUR); leave(crewOf.IXM[3].id, 'CL', addDays(today, 4), 1, 'waiting', 'Personal work', now - 8 * HOUR); leave(crewOf.PAT[5].id, 'SL', addDays(today, -9), 1, 'refused', 'Unwell');
  for (const [a, i, d, c] of [['CJB', 2, 1, 'O'], ['CJB', 3, 2, 'O'], ['CJB', 8, 4, 'O'], ['VGA', 2, 2, 'O'], ['VGA', 4, 2, 'O']]) { const s = crewOf[a][i], dt = addDays(wk, d); put('roster', { id: `${s.id}|${dt}`, emp: s.id, ap: a, date: dt, c }); }

  /* the sample employee can always try "time in": their shift starts within the last few minutes */
  const mine = keep.attendance?.[`${demo.id}|${today}`], start = mine?.s || Math.floor(now / (10 * MIN)) * 10 * MIN; put('roster', { id: `${demo.id}|${today}`, emp: demo.id, ap: home, date: today, c: 'G', s: clock(start), e: clock(start + 8 * HOUR) });

  /* attendance for this month and the two before it */
  for (const a of lives) for (const s of crewOf[a.id]) for (const d of range(from, today)) {
    const h = R.shift(S, s, d), r = seed(s.id + d); if (!R.works(h.c) || h.start > now) continue; if (s.id === demo.id && d === today) continue;
    const id = `${s.id}|${d}`, x = r(), away = x < .022 && d < today || d === today && a.id === home && s.id === crewOf[home][{ M: 4, A: 9, N: 12 }[h.c] ?? 4].id && h.c !== 'G';
    if (away) { if (now >= h.start + 30 * MIN) put('attendance', { id, emp: s.id, ap: a.id, date: d, c: h.c, s: h.start, e: h.end, absent: h.start + 30 * MIN }); continue; }
    const inn = h.start + Math.round((x > .955 ? 12 + r() * 26 : -14 + r() * 18) * 60) * 1000, out = h.end + Math.round(r() * 14 * 60) * 1000, off = () => (r() - .5) * .006, dot = m => { const p = { lat: +(a.lat + off()).toFixed(5), lng: +(a.lng + off()).toFixed(5) }; return { ...p, acc: 8 + Math.round(r() * 14), dist: R.metres(a, p), mode: 'gps', photo: 'sample' }; };
    if (inn > now) continue; const fresh = now - inn < 95 * MIN && r() < .5, redo = !fresh && r() < .035;
    put('attendance', { id, emp: s.id, ap: a.id, date: d, c: h.c, s: h.start, e: h.end, in: { t: inn, ...dot() }, ...(out < now ? { out: { t: out, ...dot() } } : {}), groom: { photo: 'sample', checks: [true, true, !redo, true], status: fresh ? 'waiting' : redo ? 'rejected' : 'approved', t: inn, ...(fresh ? {} : { by: crewOf[a.id][0].name, done: Math.min(now, inn + 9 * MIN), note: redo ? 'Shoes need polish' : '' }) } });
  }
  // The supervisor always has at least two uniform photos to check
  const onNow = crewOf[home].filter(s => R.working(S, s, now)); let wait = onNow.filter(s => R.working(S, s, now).groom.status === 'waiting').length;
  for (const s of onNow) if (wait < 2) { const a = R.working(S, s, now); if (a.groom.status !== 'waiting') { a.groom = { photo: 'sample', checks: [true, true, true, true], status: 'waiting', t: a.in.t }; wait++; } }
  const seen = Object.values(S.attendance).filter(a => a.date >= addDays(today, -1) && a.ap === home); for (const a of seen) { const nm = S.staff[a.emp].name; if (a.in) log(a.in.t, a.ap, nm, 'staff', 'attendance', `Timed in, ${a.in.dist} m from the airport point`, a.emp); if (a.out) log(a.out.t, a.ap, nm, 'staff', 'attendance', 'Timed out', a.emp); if (a.absent) log(a.absent, a.ap, 'System', 'system', 'attendance', `${nm} marked absent for the ${R.shift(S, S.staff[a.emp], a.date).n.toLowerCase()} shift`, a.emp); if (a.absent && a.date === today) note(a.absent, { role: 'supervisor', ap: a.ap }, `${nm} has not come in today. Find cover.`, 'attendance', 'bad'); if (a.groom?.status === 'waiting') note(a.groom.t, { role: 'supervisor', ap: a.ap }, `${nm} timed in. Uniform photo to check.`, 'grooming'); }

  /* attendance sheets for the client */
  for (const a of lives) for (const d of range(from, addDays(today, -1))) {
    const ago = -Math.round((Date.parse(d) - Date.parse(today)) / DAY); if (crewOf[a.id].some(s => ['on', 'due', 'awaited'].includes(R.status(S, s, d, now).k))) continue;
    const back = ago === 2 && a.id === home ? { [crewOf[home][5].id]: 'Our gate log shows a later arrival. Please check.' } : {}, st = ago === 1 ? 'sent' : Object.keys(back).length ? 'returned' : 'approved';
    put('sheets', { id: `${a.id}|${d}`, ap: a.id, date: d, status: st, sent: Math.min(now, at(addDays(d, 1), '09:10')), by: crewOf[a.id][0].name, back, note: '', round: 1, ...(st === 'sent' ? {} : { decided: Math.min(now, at(addDays(d, 1), '15:30')), who: `Terminal Manager, ${a.name}` }) });
  }

  /* service on past days, summed up */
  for (const a of lives) for (const d of range(addDays(today, -120), addDays(today, -1))) {
    const r = seed(a.id + d + 'svc'), ago = R.dayOf && (Date.parse(today) - Date.parse(d)) / DAY, base = { CJB: 46, IXM: 38, VGA: 41, PAT: 63, IDR: 55 }[a.id], wkend = [5, 6, 0].includes(dow(d)) ? 1.18 : 1, all = Math.round(base * wkend * (.88 + r() * .26)), met = all - Math.floor(r() * 3), good = { CJB: .965, IXM: .957, VGA: .934, PAT: .912, IDR: .948 }[a.id] - ago * .0004 + (r() - .5) * .05, rated = Math.round(all * (.3 + r() * .16)), types = {}, share = { wheel: .3, elder: .15, family: .12, guide: .16, lang: .08, bags: .15, med: .04 };
    for (const k in share) types[k] = Math.round(all * share[k] * (.8 + r() * .4)); put('daily', { id: `${a.id}|${d}`, ap: a.id, d, assists: all, met, ontime: Math.min(met, Math.round(met * good)), rated, stars: Math.round(rated * ({ CJB: 4.72, IXM: 4.66, VGA: 4.58, PAT: 4.49, IDR: 4.63 }[a.id] - ago * .0008 + (r() - .5) * .22)), types, asked: QUERIES.map((_, i) => Math.round([64, 52, 38, 31, 22, 27, 18, 14][i] * wkend * (.7 + r() * .6))) });
  }
  /* today’s requests, up to this minute */
  const names = ['Mrs. Fernandes', 'Raghav Pillai', 'S. Banerjee', 'Anil Kohli', 'The Mathew family', 'Mr. D’Souza', 'Zainab Ali', 'Gopal Iyer', 'Rukmini Bai', 'Harpreet Gill', 'Mrs. Lakshmanan', 'P. Chakraborty', 'Joseph Kurian', 'Nirmala Joshi'], tw = ['wheel', 'wheel', 'wheel', 'elder', 'elder', 'guide', 'guide', 'family', 'bags', 'bags', 'lang', 'med'], zs = Object.keys(ZONES), md = today.slice(5, 7) + today.slice(8);
  for (const a of lives) {
    const r = seed(a.id + today + 'rq'), team = crewOf[a.id], many = { CJB: 46, IXM: 38, VGA: 41, PAT: 63, IDR: 55 }[a.id], first = at(today); let q = 0;
    for (let i = 0; i < many; i++) {
      const t = first + (i + r()) / many * DAY; if (t > now - 40 * MIN) break; const type = pick(r, tw), who = team.filter(s => { const x = S.attendance[`${s.id}|${today}`] || S.attendance[`${s.id}|${addDays(today, -1)}`]; return x?.in && x.in.t < t && (!x.out || x.out.t > t + 40 * MIN) && x.e > t; }), s = who.length ? pick(r, who) : team[1], go = t + (1 + r() * 2) * MIN, met = go + (2 + r() * (type === 'med' ? 1 : r() < .1 ? 14 : 5)) * MIN, end = met + (8 + r() * 16) * MIN, st = r() < .42 ? (r() < .82 ? 5 : r() < .8 ? 4 : 3) : 0;
      put('requests', { id: `R${md}-${a.id}${String(++q).padStart(2, '0')}`, key: `k${a.id}${i}`, ap: a.id, type, name: pick(r, names), flight: `6E ${200 + Math.floor(r() * 700)}`, zone: pick(r, zs), note: '', party: 1 + Math.floor(r() * 3), pin: '4821', status: 'done', staff: s.id, t: { new: t, assigned: go, helping: met, done: end }, ...(st ? { rating: st } : {}) });
    }
    const free = R.onDuty(S, a.id, now).filter(s => s.id !== demo.id), live = (type, zone, name, ago, status, s, more = {}) => put('requests', { id: `R${md}-${a.id}${String(++q).padStart(2, '0')}`, key: `k${a.id}x${q}`, ap: a.id, type, name, flight: 'AI 547', zone, note: '', party: 1, pin: '4821', status, staff: s?.id || null, t: { new: now - ago * MIN, ...(s ? { assigned: now - (ago - 1.5) * MIN } : {}), ...(status === 'helping' ? { helping: now - (ago - 6) * MIN } : {}) }, ...more });
    if (free[0]) live('wheel', 'g2', 'Mrs. Lakshmanan', 21, 'helping', free[0]); if (free[1]) live('family', 'sec', 'The Mathew family', 5, 'assigned', free[1], { party: 4 });
    if (a.id === home) { live('wheel', 'ent', 'Rukmini Bai', 2, 'new', null, { note: 'Speaks Malayalam. Travelling alone.' }); live('elder', 'ext', 'Joseph Kurian', 6, 'new', null, { flight: '6E 6184' }); } else if (r() < .6) live('bags', 'bag', 'Harpreet Gill', 3, 'new', null);
    put('tally', { id: `${a.id}|${today}`, ap: a.id, d: today, n: QUERIES.map((_, i) => Math.round([64, 52, 38, 31, 22, 27, 18, 14][i] * Math.max(.05, (now - first) / DAY) * (.8 + r() * .4))) });
  }
  for (const q of Object.values(S.requests).filter(q => q.ap === home && q.t.new > now - 3 * HOUR)) { log(q.t.new, home, q.name, 'passenger', 'request', `Asked for ${SERVICES[q.type].n.toLowerCase()} at ${ZONES[q.zone].n}`, q.id); if (q.t.helping) log(q.t.helping, home, S.staff[q.staff].name, 'staff', 'request', 'Reached the passenger, PIN matched', q.id); if (q.t.done) log(q.t.done, home, S.staff[q.staff].name, 'staff', 'request', 'Finished the request', q.id); }

  /* departures shown to passengers */
  for (const a of lives) [[15, 'DELHI', '2', 'Boarding', '6E 6184'], [40, 'MUMBAI', '1', 'On time', 'AI 547'], [65, 'KOLKATA', '4', 'Delayed', '6E 331'], [95, 'CHENNAI', '3', 'On time', '6E 7128'], [130, 'HYDERABAD', '2', 'On time', 'IX 2904']].forEach(([m, to, gate, status, flight]) => { const t = Math.ceil(now / (5 * MIN)) * 5 * MIN + m * MIN; put('flights', { id: `${a.id}|${flight}`, ap: a.id, flight, date: iso(t), time: clock(t), t, to, gate, status }); });

  /* guests */
  GUESTS.forEach(([name, post, org, food, drink, special], i) => put('vips', { id: `G${i + 1}`, name, post, org, food, drink, special, since: at5('2026-05-02') }));
  let v = 0; const visit = (ap, vip, t, status, more = {}) => { const team = crewOf[ap]; return put('visits', { id: `V${iso(t).slice(5).replace('-', '')}-${++v}`, ap, vip, t, dir: v % 3 ? 'arrival' : 'departure', flight: '6E 6184', party: 1 + v % 3, staff: team[(v * 4) % 12 + 1].id, status, ...(status === 'done' ? { arrived: t + 4 * MIN, done: t + 31 * MIN, stars: 4 + v % 2, note: '' } : {}), ...more }); };
  { const r = seed(today.slice(0, 7) + 'vip'); for (let i = 0; i < 46; i++) { const d = addDays(today, -2 - Math.floor(r() * 85)); visit(pick(r, lives).id, `G${2 + Math.floor(r() * 7)}`, at(d, `${String(7 + Math.floor(r() * 13)).padStart(2, '0')}:${pick(r, ['05', '20', '40', '50'])}`), 'done', { stars: r() < .8 ? 5 : 4 }); } }
  for (const [ap, ago, note, stars] of [['CJB', 71, 'Asked for a quiet corner while waiting for the car', 5], ['IXM', 44, 'Lift was busy, used the staff lift', 4], ['CJB', 26, 'Enjoyed the filter coffee', 5], ['CJB', 9, 'Attendant needed help with one bag', 5]]) visit(ap, 'G1', at(addDays(today, -ago), '11:20'), 'done', { note, stars });
  const r5 = t => Math.round(t / (5 * MIN)) * 5 * MIN, due = visit(home, 'G1', r5(now + 20 * MIN), 'expected', { dir: 'arrival', flight: '6E 331', party: 2, staff: boss.id, warned: now - 6 * MIN });
  visit(home, 'G2', r5(now + 95 * MIN), 'expected', { dir: 'departure', flight: 'AI 547', party: 1, staff: null }); visit(home, 'G6', r5(now + 4 * HOUR), 'expected', { dir: 'arrival', flight: '6E 7128', party: 3, staff: null }); if (now - 2 * HOUR > at(today)) visit(home, 'G7', r5(now - 2 * HOUR), 'done', { note: '', stars: 5 }); visit('PAT', 'G5', r5(now + 50 * MIN), 'expected'); visit('VGA', 'G8', r5(now + 3 * HOUR), 'expected');
  note(now - 6 * MIN, { role: 'supervisor', ap: home }, `${S.vips.G1.name} is due at ${clock(due.t)}, visit number 5`, `vip-${due.id}`, 'vip');

  /* complaints, thanks and suggestions */
  const say = (ap, kind, ago, name, text, topic, more = {}) => { const t = now - ago * HOUR, c = put('cases', { id: `C${iso(t).slice(5).replace('-', '')}-${++n % 1000}`, key: `c${n}`, ap, kind, status: kind === 'complaint' ? 'open' : 'new', level: 0, t, msgs: [], name, contact: '', text, topic, ...more }); return c; }, fix = (c, h, text) => { c.status = 'closed'; c.closed = c.t + h * HOUR; c.msgs.push({ who: crewOf[c.ap][0].name, t: c.closed, text }); };
  say(home, 'complaint', 3.2, 'Anil Kohli', GRIPES[0][1], GRIPES[0][0]); const old = say(home, 'complaint', 6.5, 'Zainab Ali', GRIPES[4][1], GRIPES[4][0], { level: 1, status: 'working', notes: [{ who: 'Time limit passed', t: now - 2.5 * HOUR, text: 'Moved to Operations manager' }] }); say('PAT', 'complaint', 1.4, 'S. Banerjee', GRIPES[2][1], GRIPES[2][0]);
  fix(say(home, 'complaint', 30, 'Gopal Iyer', GRIPES[1][1], GRIPES[1][0]), 5, 'We are sorry. The gate changed late and our desk had the old list. The desk screen now updates every minute.'); fix(say(home, 'complaint', 76, 'Nirmala Joshi', GRIPES[5][1], GRIPES[5][0], { from: 'client', by: 'client' }), 9, 'One more person now joins the desk from 18:00 to 21:00.');
  say(home, 'appreciation', 4, 'Mrs. Fernandes', `${demo.name.split(' ')[0]} ${PRAISE[0]}`, 'Other', { emp: demo.id }); say(home, 'suggestion', 9, 'Raghav Pillai', 'Please add a phone charging point near the help desk.', 'Other');
  { const r = seed(monthOf(today) + 'cases'); for (const a of lives) for (let i = 0; i < 16; i++) { const ago = 40 + r() * 24 * 75; if (r() < .5) { const s = pick(r, crewOf[a.id]); say(a.id, 'appreciation', ago, pick(r, names), `${s.name.split(' ')[0]} ${pick(r, PRAISE)}`, 'Other', { emp: s.id, status: 'closed', closed: now - ago * HOUR + 3 * HOUR }); } else { const g = pick(r, GRIPES); fix(say(a.id, 'complaint', ago, pick(r, names), g[1], g[0]), r() < .93 ? 2 + r() * 18 : 30, 'Thank you for telling us. We have spoken to the team and put this right.'); } } }

  /* incidents at different stages */
  const inc = (ap, ago, type, sev, zone, what, status, more = {}) => { const t = now - ago * HOUR, by = crewOf[ap][3], order = ['reported', 'investigating', 'actions', 'verify', 'closed'], upto = order.indexOf(status); return put('incidents', { id: `I${iso(t).slice(5).replace('-', '')}-${++n % 1000}`, ap, type, sev, zone, title: `${type} at ${ZONES[zone].n}`, what, people: '', photo: null, summary: '', t, by: by.id, who: by.name, status, level: 0, actions: [], steps: order.slice(0, upto + 1).map((s, i) => ({ s, t: t + i * 5 * HOUR, who: i ? crewOf[ap][0].name : by.name })), ...more }); };
  const act = (kind, text, owner, d, done) => ({ id: `a${++n}`, kind, text, owner, due: addDays(today, d), ...(done ? { done: now - done * HOUR, by: owner } : {}) });
  inc(home, 2.2, 'Passenger injury', 'medium', 'ext', 'A passenger slipped on a wet patch near the arrivals exit. First aid was given. The passenger walked away without help.', 'reported');
  inc(home, 40, 'Equipment damage', 'low', 'chk', 'The left brake of wheelchair 7 does not hold.', 'actions', { cause: 'The brake cable was worn. Monthly checks did not include brakes.', summary: 'One wheelchair was taken out of use because its brake was worn.', authority: 'Not needed', actions: [act('corrective', 'Replace the brake cable on wheelchair 7', 'Harish Babu', 1, 6), act('preventive', 'Add brakes to the weekly wheelchair check', boss.name, 3)] });
  inc('IDR', 60, 'Staff injury', 'high', 'bag', 'A team member hurt their wrist while lifting a heavy bag.', 'verify', { cause: 'The bag was lifted alone. No trolley was free at the belt.', summary: 'A team member hurt their wrist while lifting. Treatment is complete.', authority: 'ESIC accident report', fileBy: addDays(today, -1), filed: { ref: 'SAMPLE-ACC-014', t: now - 50 * HOUR, who: crewOf.IDR[0].name }, actions: [act('corrective', 'Keep two spare trolleys at each belt', 'Lokesh Rathore', -1, 20), act('preventive', 'Repeat lifting training for the afternoon team', crewOf.IDR[0].name, 0, 4)] });
  inc('PAT', 210, 'Lost child', 'high', 'hall', 'A child aged 6 was separated from the family in the waiting hall and was found at Gate 3 within 7 minutes.', 'closed', { cause: 'The family queue and boarding queue crossed.', summary: 'A child was reunited with the family in 7 minutes.', authority: 'Not needed', actions: [act('preventive', 'Offer wrist tags to families at the help desk', crewOf.PAT[0].name, -5, 150)], proof: 'Wrist tags in use for a week. Desk log checked.', closed: now - 120 * HOUR });

  for (const i of Object.values(S.incidents)) if (R.isOpen(i)) i.level = R.levelNow(S, i, now);

  /* lost items */
  [['found', 'Black backpack with a red zip', 'Bag', 'sec', 3], ['lost', 'Black backpack, some books inside', 'Bag', 'hall', 2], ['found', 'Reading glasses in a brown case', 'Other', 'g1', 8], ['lost', 'Silver earring', 'Jewellery', 'bag', 26], ['found', 'Child’s blue water bottle', 'Other', 'hall', 30, 1]].forEach(([side, item, cat, zone, ago, back], i) => put('lost', { id: `L${10 + i}`, key: `l${i}`, ap: home, side, item, cat, zone, by: side === 'found' ? crewOf[home][i + 2].name : names[i], contact: '', t: now - ago * HOUR, status: back ? 'returned' : side === 'found' ? 'held' : 'searching', ...(back ? { to: names[i + 4], done: now - 20 * HOUR } : {}) }));

  /* salaries, statutory documents */
  const months = [1, 2].map(i => addMonths(monthOf(today), -i));
  for (const m of months) { const team = R.all(S, 'staff').filter(s => s.status === 'active'), t = at(addMonths(m, 1) + '-05', '16:20'), early = t > now; for (const s of team) put('payslips', { id: `${s.id}|${m}`, ...R.salary(S, s, m, now), published: early ? false : t }); put('payruns', { id: m, status: early ? 'draft' : 'published', t: Math.min(now, t - DAY), by: 'Farida Sultana', n: team.length, ...(early ? {} : { done: t }) }); }
  let dn = 100; const doc = d => put('docs', { id: `D${++dn}`, file: null, name: '', size: 0, access: 'download', by: 'Farida Sultana', versions: [], ...d });
  for (const a of lives) {
    for (const m of months) if (S.payruns[m].status === 'published') for (const k of ['wage', 'slip', 'pf', 'esi', 'clra']) if (!(k === 'clra' && m === months[0] && a.id === 'VGA')) doc({ ap: a.id, type: k, title: `${DOC_TYPES[k].n}, ${monthName(m)}`, period: m, expires: null, made: k, access: k === 'slip' ? 'view' : 'download', t: at(addMonths(m, 1) + '-06', '11:15') });
    doc({ ap: a.id, type: 'form5', title: 'Form V, principal employer certificate', period: null, expires: addDays(today, 210), made: 'form5', t: at5('2026-06-01') });
    doc({ ap: a.id, type: 'licence', title: 'Contract labour licence', period: null, expires: addDays(today, a.id === 'IDR' ? 16 : 260), made: 'licence', t: at5('2026-06-01') }); doc({ ap: a.id, type: 'licence', title: 'Shops and establishments registration', period: null, expires: addDays(today, 420), made: 'licence', access: 'view', t: at5('2026-06-01') });
  }
  for (const [k, title] of [['offer', 'Offer letter'], ['photo', 'Passport photo'], ['pan', 'PAN card'], ['training', 'Training certificate']]) doc({ emp: demo.id, ap: home, type: k, title, made: 'empdoc', t: demo.agreed });
  for (const d of Object.values(S.docs).filter(d => d.ap === home && d.period === months[0])) { log(d.t, home, d.by, 'hr', 'doc', `Uploaded ${d.title}`, d.id); if (d.type === 'wage' && d.t + 2 * DAY < now) log(d.t + 2 * DAY, home, 'Terminal Manager, Coimbatore', 'client', 'doc', `Downloaded ${d.title}`, d.id); }

  /* emailed reports */
  put('schedules', { id: 'T1', ap: home, report: 'attendance', every: 'daily', hour: '08:00', to: ['terminal.manager@example.com'], on: true, last: now }); put('schedules', { id: 'T2', ap: home, report: 'performance', every: 'weekly', hour: '09:00', to: ['terminal.manager@example.com', 'operations@example.com'], on: true, last: now });
  for (const a of lives.slice(1)) put('schedules', { id: `T${a.id}`, ap: a.id, report: 'attendance', every: 'daily', hour: '08:00', to: [`terminal.${a.id.toLowerCase()}@example.com`], on: true, last: now });
  for (const i of [1, 2, 3]) { const t = at(addDays(today, 1 - i), '08:00'); if (t < now) put('outbox', { id: `O${i}`, ap: home, t, to: ['terminal.manager@example.com'], subject: `Attendance report, Coimbatore, ${day(addDays(today, -i))}`, report: 'attendance', status: 'sample' }); }

  /* alerts for the other logins */
  note(now - 5 * HOUR, { role: 'supervisor', ap: home }, 'Priya Raman'.length ? `${S.staff.E1004.name} asked for leave from ${day(addDays(wk, 1))}` : '', 'leave'); note(now - 2.2 * HOUR, { role: 'supervisor', ap: home }, 'Medium incident: Passenger injury at Arrivals exit', 'incidents', 'bad'); note(now - 2.5 * HOUR, { role: 'management' }, `${old.id} moved to Operations manager: ${old.text}`, 'feedback', 'bad'); note(now - 3 * HOUR, { role: 'supervisor', ap: home }, 'Complaint from Anil Kohli', 'feedback', 'bad');
  note(now - 26 * HOUR, { role: 'management' }, 'High incident at Indore: Staff injury', 'incidents', 'bad'); note(at(today, '09:00'), { role: 'hr' }, 'Indore: 3 documents need attention', 'compliance'); note(now - 7 * HOUR, { role: 'hr' }, `Ilakkiya Senthamarai uploaded address proof`, 'person-E8000'); note(now - 4 * HOUR, { emp: demo.id, ap: home }, 'Mrs. Fernandes thanked you', 'today');
  if (S.payruns[months[0]].status === 'published') note(S.payruns[months[0]].done, { emp: demo.id, ap: home }, `Your payslip for ${monthName(months[0])} is ready`, 'pay'); for (const sh of Object.values(S.sheets)) if (sh.status === 'sent' && sh.ap === home) note(sh.sent, { role: 'client', ap: home }, `Attendance for ${day(sh.date)} is ready to approve`, 'attendance');
  // Shift alerts and the like are numbered by time, so the newest is always last
  for (const c of ['log', 'notices']) { const l = Object.values(S[c]).sort((a, b) => a.t - b.t), k = c === 'log' ? 'n' : 'm'; S[c] = {}; l.forEach((x, i) => put(c, { ...x, id: k + String(i + 1).padStart(8, '0') })); }
  return S;
}
