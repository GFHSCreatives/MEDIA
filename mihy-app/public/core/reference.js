// Fixed lists the whole system shares. Things a manager can change live in the "setup" record instead.
export const COLLECTIONS = ['airports', 'setup', 'users', 'staff', 'roster', 'attendance', 'sheets', 'leaves', 'requests', 'vips', 'visits', 'cases', 'incidents', 'docs', 'files',
  'payruns', 'payslips', 'lost', 'notices', 'schedules', 'outbox', 'flights', 'tally', 'daily', 'keys', 'log'];

export const ROLES = {
  staff: { n: 'Employee', d: 'Time in and out, tasks, leave, payslips' },
  supervisor: { n: 'Station supervisor', d: 'Runs one airport' },
  hr: { n: 'HR and payroll', d: 'People, onboarding, KYC, salary' },
  management: { n: 'Management', d: 'Every airport and every module' },
  client: { n: 'Airport client', d: 'AAI view of one airport' },
};

// Terminal zones, in percent of the plan
export const ZONES = {
  g1: { n: 'Gate 1', hi: 'गेट 1', ta: 'கேட் 1', r: [3, 17, 21.5, 15] }, g2: { n: 'Gate 2', hi: 'गेट 2', ta: 'கேட் 2', r: [27, 17, 21.5, 15] },
  g3: { n: 'Gate 3', hi: 'गेट 3', ta: 'கேட் 3', r: [51, 17, 21.5, 15] }, g4: { n: 'Gate 4', hi: 'गेट 4', ta: 'கேட் 4', r: [75, 17, 22, 15] },
  sec: { n: 'Security', hi: 'सुरक्षा जाँच', ta: 'பாதுகாப்பு சோதனை', r: [3, 36, 30, 21] }, hall: { n: 'Waiting hall', hi: 'प्रतीक्षालय', ta: 'காத்திருப்பு கூடம்', r: [35.5, 36, 32, 21] },
  med: { n: 'Medical room', hi: 'चिकित्सा कक्ष', ta: 'மருத்துவ அறை', r: [70, 36, 27, 21] },
  chk: { n: 'Check-in', hi: 'चेक-इन', ta: 'செக்-இன்', r: [3, 61, 33, 20] }, desk: { n: 'Help desk', hi: 'सहायता डेस्क', ta: 'உதவி மையம்', r: [38.5, 61, 23, 20] },
  bag: { n: 'Baggage belts', hi: 'सामान बेल्ट', ta: 'பயணப்பை பகுதி', r: [64, 61, 33, 20] },
  ent: { n: 'Departures entrance', hi: 'प्रस्थान द्वार', ta: 'புறப்பாடு நுழைவாயில்', r: [3, 85, 45.5, 12] }, ext: { n: 'Arrivals exit', hi: 'आगमन निकास', ta: 'வருகை வெளியேறும் வழி', r: [51, 85, 46, 12] },
};

// Minutes: target time for a helper to reach the passenger, until setup changes it
export const SERVICES = {
  wheel: { n: 'Wheelchair', hi: 'व्हीलचेयर', ta: 'சக்கர நாற்காலி', d: 'From kerb to seat, or belt to car', dh: 'द्वार से सीट तक, या बेल्ट से कार तक', dt: 'வாசலிலிருந்து இருக்கை வரை', m: 10, skill: 'Wheelchair handling' },
  elder: { n: 'Senior citizen', hi: 'वरिष्ठ नागरिक', ta: 'மூத்த குடிமக்கள்', d: 'Someone to walk with you', dh: 'साथ चलने के लिए सहायक', dt: 'உங்களுடன் வர ஒருவர்', m: 10, skill: 'Assisted travel' },
  family: { n: 'Infant and family', hi: 'शिशु और परिवार', ta: 'குழந்தை மற்றும் குடும்பம்', d: 'Strollers, baby care room, queues', dh: 'स्ट्रोलर, शिशु कक्ष, कतार', dt: 'ஸ்ட்ரோலர், குழந்தை அறை, வரிசை', m: 10, skill: 'Assisted travel' },
  guide: { n: 'Meet and guide', hi: 'मार्गदर्शन', ta: 'வழிகாட்டுதல்', d: 'First flight or a tight connection', dh: 'पहली उड़ान या कम समय का कनेक्शन', dt: 'முதல் விமானப் பயணம் அல்லது குறைந்த நேர இணைப்பு', m: 10, skill: 'Assisted travel' },
  lang: { n: 'Language help', hi: 'भाषा सहायता', ta: 'மொழி உதவி', d: 'Talk to staff in your language', dh: 'अपनी भाषा में बात करें', dt: 'உங்கள் மொழியில் பேசுங்கள்', m: 8, skill: 'Interpretation' },
  bags: { n: 'Bags and trolley', hi: 'सामान और ट्रॉली', ta: 'பைகள் மற்றும் ட்ராலி', d: 'Heavy bags, trolleys, delayed bags', dh: 'भारी सामान, ट्रॉली, देर से आया सामान', dt: 'கனமான பைகள், ட்ராலி, தாமதமான பைகள்', m: 10, skill: 'Assisted travel' },
  med: { n: 'Medical help', hi: 'चिकित्सा सहायता', ta: 'மருத்துவ உதவி', d: 'Feeling unwell, need the medical room', dh: 'अस्वस्थ हैं, चिकित्सा कक्ष चाहिए', dt: 'உடல்நலம் சரியில்லை, மருத்துவ அறை தேவை', m: 3, skill: 'First aid' },
};
export const QUERIES = ['Directions', 'Flight status', 'Check-in', 'Baggage', 'Wi-Fi and charging', 'Cab and transport', 'Food and shops', 'Special assistance'];
export const SKILLS = ['Wheelchair handling', 'Assisted travel', 'Interpretation', 'First aid', 'VIP protocol'];

export const SHIFTS = { M: { n: 'Morning', s: '06:00', e: '14:00' }, A: { n: 'Afternoon', s: '14:00', e: '22:00' }, N: { n: 'Night', s: '22:00', e: '06:00' }, G: { n: 'General', s: '09:30', e: '17:30' }, O: { n: 'Off' }, L: { n: 'Leave' } };
export const GROOMING = ['Full uniform, clean and ironed', 'Name badge and entry pass visible', 'Hair neat, shaved or tied back', 'Shoes black and polished'];
export const PRESHIFT = ['Desk clean, leaflets stocked', 'Radio tested with control room', 'Handover note read'];

export const LEAVES = { CL: { n: 'Casual leave', days: 8 }, SL: { n: 'Sick leave', days: 8 }, EL: { n: 'Earned leave', days: 15 }, LWP: { n: 'Leave without pay', days: 0 } };

export const DOC_TYPES = {
  wage: { n: 'Wage register', every: 'month' }, slip: { n: 'Wage slips', every: 'month' }, form5: { n: 'Form V', d: 'Principal employer certificate', every: 'expiry' },
  pf: { n: 'PF records', d: 'ECR and payment challan', every: 'month' }, esi: { n: 'ESI records', d: 'Contribution history and challan', every: 'month' },
  clra: { n: 'CLRA compliance', d: 'Muster roll, registers, returns', every: 'month' }, licence: { n: 'Licences and certificates', every: 'expiry' },
};
export const EMP_DOCS = { aadhaar: 'Aadhaar', pan: 'PAN card', address: 'Address proof', bank: 'Bank proof', education: 'Education certificate', photo: 'Passport photo', offer: 'Offer letter', training: 'Training certificate' };
// Checks a person must clear before airport duty
export const KYC = { aadhaar: { n: 'Aadhaar', d: 'Only the last 4 digits are kept' }, pan: { n: 'PAN' }, address: { n: 'Address' }, police: { n: 'Police verification' }, employer: { n: 'Previous employer' } };
export const KYC_STATUS = { none: 'Not received', received: 'Received', sent: 'Sent for checking', verified: 'Verified', failed: 'Not cleared' };
export const ONBOARD = [['form', 'Registration form'], ['kyc', 'KYC documents'], ['pf', 'PF enrolment'], ['uan', 'UAN'], ['esi', 'ESI registration'], ['pass', 'Entry pass and training'], ['ready', 'Ready for duty']];

export const CASE_KINDS = { complaint: 'Complaint', appreciation: 'Appreciation', suggestion: 'Suggestion' };
export const CASE_TOPICS = ['Waiting time', 'Staff behaviour', 'Wheelchair service', 'Wrong information', 'Cleanliness of desk', 'Language', 'Other'];
export const INCIDENTS = ['Passenger injury', 'Staff injury', 'Medical emergency', 'Security concern', 'Lost child', 'Equipment damage', 'Passenger dispute', 'Other'];
export const SEVERITY = { low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical' };
export const STAGES = [['reported', 'Reported'], ['investigating', 'Investigating'], ['actions', 'Actions under way'], ['verify', 'Checking the fix'], ['closed', 'Closed']];
export const AUTHORITIES = ['Not needed', 'ESIC accident report', 'Labour office', 'CISF or police', 'Airport operator'];
export const LANGS = ['Hindi', 'English', 'Tamil', 'Telugu', 'Bengali', 'Urdu', 'Malayalam', 'Kannada', 'Marathi', 'Gujarati', 'Bhojpuri', 'Japanese', 'Sinhala', 'French'];

export const SETUP = {
  id: 'main', company: 'Global Flight Handling Services Pvt. Ltd.', division: 'May I Help You Services Division', address: 'No. 158, Rayala Towers, 1st floor, Mount Road, Anna Salai, Chennai 600002',
  targets: { ontime: 95, csat: 4.5, coverage: 98, resolved: 95, attendance: 97, grooming: 98 },
  reach: Object.fromEntries(Object.entries(SERVICES).map(([k, s]) => [k, s.m])),
  grace: 10, absentAfter: 30, photoDays: 90,
  // Hours each level has before the case moves up
  escalation: { complaint: [4, 12, 24], incident: { low: [24, 48, 72], medium: [12, 24, 48], high: [4, 8, 24], critical: [1, 2, 4] } },
  levels: ['Station supervisor', 'Operations manager', 'Head of division'],
  payroll: { pf: 12, eps: 8.33, ceilings: [['2026-10', 25000], ['2014-09', 15000]], esiEmp: 0.75, esiEr: 3.25, esiCeiling: 21000, edli: 0.5, admin: 0.5 },
};
