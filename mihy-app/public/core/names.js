// Matching names on a VIP list to people we have looked after before.
const TITLES = /\b(shri|sri|smt|sm|kum|mr|mrs|ms|miss|dr|prof|justice|hon|honble|honourable|adv|capt|col|maj|gen|lt|wg|cdr|air|cmde|retd|er|ca|sir|madam|mp|mla|ias|ips|ifs|irs)\b\.?/g;
export const plain = n => String(n || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’'`]/g, '').replace(/[().,/-]/g, ' ').replace(TITLES, ' ').replace(/\s+/g, ' ').trim();
function edits(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
  return p[b.length];
}
// 1 is the same name. Initials count as a match for a full word ("R. Menon" and "Raghav Menon").
export function likeness(a, b) {
  const x = plain(a).split(' ').filter(Boolean), y = plain(b).split(' ').filter(Boolean);
  if (!x.length || !y.length) return 0;
  const [s, l] = x.length <= y.length ? [x, [...y]] : [y, [...x]]; let sum = 0, full = 0;
  for (const w of s) {
    let best = 0, at = -1;
    l.forEach((v, i) => { const e = w === v ? 1 : (w.length === 1 || v.length === 1) ? (w[0] === v[0] ? .8 : 0) : 1 - edits(w, v) / Math.max(w.length, v.length); if (e > best) { best = e; at = i; } });
    if (best >= .75) { sum += best; if (best > .8) full++; l.splice(at, 1); }
  }
  return full ? sum / Math.max(s.length, (x.length + y.length) / 2) : 0;
}
export function matchVip(vips, name, org = '') {
  let best = null, score = 0;
  for (const v of vips) { const s = likeness(v.name, name) + (org && v.org && plain(v.org) === plain(org) ? .1 : 0); if (s > score) { score = s; best = v; } }
  return score >= .82 ? best : null;
}
