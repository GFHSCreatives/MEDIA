// Reference data, sample records and the saved state. No DOM code in this file.
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

const AIRPORTS = [
  { id: 'VNS', name: 'Varanasi', min: { M: 3, A: 3, N: 1 } },
  { id: 'PAT', name: 'Patna', min: { M: 2, A: 2, N: 1 } },
  { id: 'IDR', name: 'Indore', min: { M: 2, A: 2, N: 1 } },
];

// Terminal zones, in percent of the plan
const ZONES = {
  g1: { n: 'Gate 1', hi: 'गेट 1', r: [3, 17, 21.5, 15] }, g2: { n: 'Gate 2', hi: 'गेट 2', r: [27, 17, 21.5, 15] },
  g3: { n: 'Gate 3', hi: 'गेट 3', r: [51, 17, 21.5, 15] }, g4: { n: 'Gate 4', hi: 'गेट 4', r: [75, 17, 22, 15] },
  sec: { n: 'Security', hi: 'सुरक्षा जाँच', r: [3, 36, 30, 21] }, hall: { n: 'Waiting hall', hi: 'प्रतीक्षालय', r: [35.5, 36, 32, 21] },
  med: { n: 'Medical room', hi: 'चिकित्सा कक्ष', r: [70, 36, 27, 21] },
  chk: { n: 'Check-in', hi: 'चेक-इन', r: [3, 61, 33, 20] }, desk: { n: 'Help desk', hi: 'सहायता डेस्क', r: [38.5, 61, 23, 20] },
  bag: { n: 'Baggage belts', hi: 'सामान बेल्ट', r: [64, 61, 33, 20] },
  ent: { n: 'Departures entrance', hi: 'प्रस्थान द्वार', r: [3, 85, 45.5, 12] }, ext: { n: 'Arrivals exit', hi: 'आगमन निकास', r: [51, 85, 46, 12] },
};

// Minutes = target time for a helper to reach the passenger
const SERVICES = {
  wheel: { n: 'Wheelchair', hi: 'व्हीलचेयर', d: 'From kerb to seat, or belt to car', dh: 'द्वार से सीट तक, या बेल्ट से कार तक', m: 10, skill: 'Wheelchair handling' },
  elder: { n: 'Senior citizen', hi: 'वरिष्ठ नागरिक', d: 'Someone to walk with you', dh: 'साथ चलने के लिए सहायक', m: 10, skill: 'Assisted travel' },
  family: { n: 'Infant and family', hi: 'शिशु और परिवार', d: 'Strollers, baby care room, queues', dh: 'स्ट्रोलर, शिशु कक्ष, कतार', m: 10, skill: 'Assisted travel' },
  guide: { n: 'Meet and guide', hi: 'मार्गदर्शन', d: 'First flight or a tight connection', dh: 'पहली उड़ान या कम समय का कनेक्शन', m: 10, skill: 'Assisted travel' },
  lang: { n: 'Language help', hi: 'भाषा सहायता', d: 'Talk to staff in your language', dh: 'अपनी भाषा में बात करें', m: 8, skill: 'Interpretation' },
  bags: { n: 'Bags and trolley', hi: 'सामान और ट्रॉली', d: 'Heavy bags, trolleys, delayed bags', dh: 'भारी सामान, ट्रॉली, देर से आया सामान', m: 10, skill: 'Assisted travel' },
  med: { n: 'Medical help', hi: 'चिकित्सा सहायता', d: 'Feeling unwell, need the medical room', dh: 'अस्वस्थ हैं, चिकित्सा कक्ष चाहिए', m: 3, skill: 'First aid' },
};

const QUERIES = ['Directions', 'Flight status', 'Check-in', 'Baggage', 'Wi-Fi and charging', 'Cab and transport', 'Food and shops', 'Special assistance'];
const CHECKLIST = ['Uniform and name badge worn', 'Airport entry pass displayed', 'Desk clean, leaflets stocked', 'Radio tested with control room', 'Handover note read'];
const SHIFTS = { M: ['Morning', '06:00 to 14:00'], A: ['Afternoon', '14:00 to 22:00'], N: ['Night', '22:00 to 06:00'], O: ['Off', 'Weekly off'], L: ['Leave', 'On leave'] };

const dayStart = t => new Date(t).setHours(0, 0, 0, 0);
const iso = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNo = t => { const d = new Date(t); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); };
const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }

function seedState() {
  const now = Date.now(), r = rng(77);
  const names = {
    VNS: ['Ananya Mishra', 'Rohit Yadav', 'Farah Siddiqui', 'Karthik Iyer', 'Pooja Singh', 'Imran Ansari', 'Neha Tripathi', 'Deepak Maurya', 'Sunita Rai', 'Vikas Pandey'],
    PAT: ['Ritu Kumari', 'Aman Raj', 'Shabnam Parveen', 'Saurabh Jha', 'Kavita Sinha', 'Manish Prasad', 'Nidhi Verma'],
    IDR: ['Priya Joshi', 'Arjun Malviya', 'Sneha Patil', 'Yusuf Khan', 'Megha Jain', 'Rahul Solanki', 'Tina Dsouza'],
  };
  const langs = [['Hindi', 'English', 'Bengali'], ['Hindi', 'English'], ['Hindi', 'English', 'Urdu'], ['Hindi', 'English', 'Tamil'], ['Hindi', 'English', 'Japanese'], ['Hindi', 'English', 'Urdu'], ['Hindi', 'English'], ['Hindi', 'English', 'Nepali'], ['Hindi', 'English'], ['Hindi', 'English', 'Sinhala']];
  const skills = [['Wheelchair handling', 'Assisted travel'], ['Wheelchair handling', 'First aid'], ['Assisted travel', 'Interpretation'], ['Interpretation', 'Assisted travel'], ['Interpretation', 'First aid'], ['Wheelchair handling'], ['Assisted travel', 'First aid'], ['Wheelchair handling', 'Assisted travel'], ['Assisted travel'], ['Wheelchair handling', 'First aid']];
  const at = ['chk', 'hall', 'desk', 'bag', 'g2', 'ent', 'sec', 'ext', 'desk', 'desk'];
  const staff = [];
  for (const a of AIRPORTS) names[a.id].forEach((n, i) => staff.push({
    id: a.id + (i + 1), ap: a.id, i, name: n, langs: langs[i], skills: skills[i], zone: at[i],
    duty: i < (a.id === 'VNS' ? 7 : 5), since: now - (70 + i * 7) * MIN,
    pass: iso(addDays(now, [210, 18, 340, 95, 160, -4, 260, 72, 301, 128][i])), // airport entry pass expiry
    train: iso(addDays(now, [120, 200, 24, 310, 88, 145, 66, 230, 12, 190][i])),  // training refresher due
    police: i !== 8, checks: i === 0 ? [0, 1, 2] : [0, 1, 2, 3, 4],
  }));

  let n = 1040; const requests = [];
  const add = (ap, type, name, flight, zone, status, ago, o = {}) => {
    const c = now - ago * MIN, q = { id: 'R' + ++n, ap, type, name, flight, zone, status, note: '', party: 1, pin: String(1000 + Math.floor(r() * 9000)), t: { new: c }, ...o };
    if (status !== 'new') q.t.assigned = c + 1.2 * MIN;
    if (status === 'helping' || status === 'done') q.t.helping = c + (o.took || 5) * MIN;
    if (status === 'done') q.t.done = q.t.helping + 14 * MIN;
    delete q.took; requests.push(q);
  };
  add('VNS', 'wheel', 'Kamla Devi', 'GX 214', 'ent', 'assigned', 4, { staff: 'VNS1', note: 'Travelling with her son. Can climb a few steps.', party: 2 });
  add('VNS', 'lang', 'Kenji Watanabe', 'GX 602', 'bag', 'new', 2, { note: 'Speaks Japanese. Needs a cab to Sarnath.' });
  add('VNS', 'family', 'Shreya Kulkarni', 'GX 338', 'chk', 'new', 5, { party: 3, note: 'Infant and a stroller.' });
  add('VNS', 'med', 'Harish Chandra', 'GX 214', 'g3', 'helping', 9, { staff: 'VNS2', took: 2, note: 'Feeling dizzy.' });
  add('VNS', 'elder', 'R. Subramaniam', 'GX 517', 'sec', 'helping', 21, { staff: 'VNS4', took: 7, party: 2 });
  [['wheel', 'Bimla Gupta', 'GX 109', 'ent', 95, 'VNS6', 8, 5], ['guide', 'Aarav Dubey', 'GX 109', 'chk', 120, 'VNS1', 6, 5], ['bags', 'Lata Mehta', 'GX 440', 'bag', 150, 'VNS7', 13, 3],
   ['wheel', 'Gopal Tiwari', 'GX 440', 'bag', 170, 'VNS2', 7, 5], ['lang', 'Nimali Perera', 'GX 602', 'bag', 200, 'VNS5', 6, 4], ['elder', 'Savitri Nair', 'GX 338', 'hall', 230, 'VNS4', 9, 5]]
    .forEach(([ty, nm, f, z, ago, s, took, rating]) => add('VNS', ty, nm, f, z, 'done', ago, { staff: s, took, rating }));
  for (const ap of ['PAT', 'IDR']) {
    add(ap, 'wheel', ap === 'PAT' ? 'Usha Devi' : 'Mohan Lal', 'GX 721', 'ent', 'new', 3);
    add(ap, 'elder', ap === 'PAT' ? 'Ram Prasad' : 'Asha Bhatt', 'GX 725', 'sec', 'assigned', 6, { staff: ap + '1' });
    add(ap, 'guide', 'Rehan Ali', 'GX 703', 'g2', 'done', 80, { staff: ap + '2', took: 8, rating: 5 });
    add(ap, 'bags', 'Jaya Sen', 'GX 703', 'bag', 'done', 130, { staff: ap + '3', took: 9, rating: 4 });
  }

  const history = {};
  AIRPORTS.forEach((a, k) => {
    history[a.id] = Array.from({ length: 28 }, (_, i) => {
      const dip = k === 0 && i > 15 && i < 19 ? 7 : 0, assists = Math.round([92, 58, 66][k] + r() * 34);
      return { d: iso(addDays(now, i - 28)), assists, ontime: Math.min(99.6, +(95.4 + r() * 3.6 - dip).toFixed(1)), csat: +(4.45 + r() * .4 - dip * .04).toFixed(2), coverage: +(97.4 + r() * 2.6 - dip * .4).toFixed(1), resolved: +(93 + r() * 7).toFixed(1) };
    });
  });

  const complaints = [
    { id: 'C301', ap: 'VNS', name: 'Lata Mehta', kind: 'Complaint', text: 'Waited too long for a trolley at the belt after landing.', t: now - 128 * MIN, status: 'open', req: 'R1048', msgs: [] },
    { id: 'C300', ap: 'VNS', name: 'Savitri Nair', kind: 'Compliment', text: 'The young man stayed with my mother until boarding. Very kind.', t: now - 205 * MIN, status: 'open', msgs: [] },
    { id: 'C299', ap: 'VNS', name: 'Pradeep Saxena', kind: 'Suggestion', text: 'Please put a sign to the help desk near Gate 4. I could not find it.', t: now - 26 * HOUR, status: 'resolved', done: now - 20 * HOUR, msgs: [{ who: 'Duty manager', t: now - 20 * HOUR, text: 'Thank you. We have asked the terminal team for a sign at Gate 4.' }] },
    { id: 'C298', ap: 'PAT', name: 'Jaya Sen', kind: 'Suggestion', text: 'More charging points near the desk would help.', t: now - 3 * HOUR, status: 'open', msgs: [] },
    { id: 'C297', ap: 'IDR', name: 'Rehan Ali', kind: 'Compliment', text: 'Clear directions and a smile.', t: now - 2 * HOUR, status: 'open', msgs: [] },
  ];
  const lost = [
    { id: 'L88', ap: 'VNS', side: 'found', item: 'Black leather wallet', cat: 'Wallet', zone: 'sec', t: now - 90 * MIN, status: 'held', by: 'Neha Tripathi' },
    { id: 'L87', ap: 'VNS', side: 'lost', item: 'Wallet, black, with a college ID', cat: 'Wallet', zone: 'sec', t: now - 60 * MIN, status: 'searching', by: 'Aarav Dubey' },
    { id: 'L86', ap: 'VNS', side: 'found', item: 'Child’s blue water bottle', cat: 'Other', zone: 'hall', t: now - 5 * HOUR, status: 'held', by: 'Farah Siddiqui' },
    { id: 'L85', ap: 'VNS', side: 'found', item: 'Phone, cracked screen, red cover', cat: 'Phone', zone: 'chk', t: now - 27 * HOUR, status: 'returned', by: 'Rohit Yadav' },
    { id: 'L84', ap: 'PAT', side: 'found', item: 'Reading glasses in brown case', cat: 'Glasses', zone: 'g1', t: now - 4 * HOUR, status: 'held', by: 'Aman Raj' },
    { id: 'L83', ap: 'IDR', side: 'lost', item: 'Grey laptop sleeve', cat: 'Bag', zone: 'hall', t: now - 4 * HOUR, status: 'searching', by: 'Asha Bhatt' },
  ];
  const roster = {};
  [0, 1, 2].forEach(i => roster[`VNS${i + 1}|${iso(addDays(now, 1))}`] = 'L');

  const log = [];
  for (const q of requests) {
    const s = staff.find(x => x.id === q.staff)?.name;
    log.push({ t: q.t.new, ap: q.ap, who: q.name, what: `Asked for ${SERVICES[q.type].n.toLowerCase()} at ${ZONES[q.zone].n}`, ref: q.id });
    if (q.t.assigned) log.push({ t: q.t.assigned, ap: q.ap, who: 'Control room', what: `Assigned ${s}`, ref: q.id });
    if (q.t.helping) log.push({ t: q.t.helping, ap: q.ap, who: s, what: 'Reached the passenger, PIN matched', ref: q.id });
    if (q.t.done) log.push({ t: q.t.done, ap: q.ap, who: s, what: 'Finished the request', ref: q.id });
  }
  log.sort((a, b) => b.t - a.t);
  return {
    v: 1, ap: 'VNS', me: 'VNS1', lang: 'en', mine: null, nextR: n + 1, nextC: 302, nextL: 89,
    staff, requests, history, complaints, lost, roster, log,
    tally: { VNS: [34, 21, 12, 17, 9, 26, 8, 6], PAT: [19, 11, 6, 9, 4, 15, 3, 2], IDR: [22, 14, 8, 7, 6, 12, 5, 3] },
    targets: { ontime: 95, csat: 4.5, coverage: 98, resolved: 95 },
    reach: Object.fromEntries(Object.entries(SERVICES).map(([k, s]) => [k, s.m])),
  };
}

// Roster: a rotating pattern, with saved changes on top
function shiftOf(S, s, t) {
  const key = `${s.id}|${iso(t)}`;
  if (S.roster[key]) return S.roster[key];
  if ((dayNo(t) + s.i * 2) % 7 === 6) return 'O';
  return s.ap === 'VNS' ? (s.i < 4 ? 'M' : s.i < 8 ? 'A' : 'N') : (s.i < 3 ? 'M' : s.i < 6 ? 'A' : 'N');
}
const works = c => c === 'M' || c === 'A' || c === 'N';

// Fill each shift below its minimum with someone who is off, keeps a weekly off, and gets rest after a night
function fillGaps(S, ap, monday) {
  const team = S.staff.filter(s => s.ap === ap.id), days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)), changes = [];
  const load = s => days.filter(d => works(shiftOf(S, s, d))).length;
  const rested = (s, d, c) => !(c === 'M' && shiftOf(S, s, addDays(d, -1)) === 'N') && !(c === 'N' && shiftOf(S, s, addDays(d, 1)) === 'M');
  for (const d of days) for (const c of ['M', 'A', 'N']) {
    let have = team.filter(s => shiftOf(S, s, d) === c).length;
    while (have < ap.min[c]) {
      const spare = team.filter(s => works(shiftOf(S, s, d)) && shiftOf(S, s, d) !== c && rested(s, d, c) && team.filter(x => shiftOf(S, x, d) === shiftOf(S, s, d)).length > ap.min[shiftOf(S, s, d)]);
      const off = team.filter(s => shiftOf(S, s, d) === 'O' && load(s) < 6 && rested(s, d, c)).sort((a, b) => load(a) - load(b));
      const pick = spare[0] || off[0];
      if (!pick) break;
      S.roster[`${pick.id}|${iso(d)}`] = c; changes.push(`${pick.name}: ${SHIFTS[c][0].toLowerCase()} on ${new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}`); have++;
    }
  }
  return changes;
}

const centre = z => { const [x, y, w, h] = ZONES[z].r; return [x + w / 2, y + h / 2]; };
const dist = (a, b) => { const [x, y] = centre(a), [p, q] = centre(b); return Math.hypot(x - p, (y - q) * .6); };
const busy = (S, s) => S.requests.find(q => q.staff === s.id && (q.status === 'assigned' || q.status === 'helping'));
const passOk = s => s.pass >= iso(Date.now());

// Rank helpers: must be on duty and hold a valid pass. Free first, then the right skill, then nearest.
function rank(S, q) {
  return S.staff.filter(s => s.ap === q.ap && s.duty && passOk(s)).map(s => {
    const b = busy(S, s), skill = s.skills.includes(SERVICES[q.type].skill), d = dist(s.zone, q.zone);
    const lang = q.type === 'lang' && s.langs.find(l => l !== 'Hindi' && l !== 'English' && q.note.toLowerCase().includes(l.toLowerCase()));
    return { s, b, skill, lang, d, score: (b ? 200 : 0) + (skill ? 0 : 40) - (lang ? 60 : 0) + d };
  }).sort((a, b) => a.score - b.score);
}
