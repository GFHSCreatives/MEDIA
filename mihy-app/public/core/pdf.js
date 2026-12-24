// A small PDF writer: text, lines, tables and the company logo. Works in the browser and on the server.
import { LOGO } from './logo.js';
const W = {
  r: [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584],
  b: [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584],
};
// Built-in PDF fonts cover English only, so other scripts are written out as "?" rather than dropped
const plain = s => String(s ?? '').replace(/₹\s?/g, 'Rs. ').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?');
export const width = (s, z, bold) => [...plain(s)].reduce((a, c) => a + W[bold ? 'b' : 'r'][c.charCodeAt(0) - 32], 0) * z / 1000;
export function wrap(s, max, z, bold) {
  const out = []; let line = '';
  for (let w of plain(s).split(' ')) { while (width(w, z, bold) > max && w.length > 1) { let k = w.length; while (k > 1 && width(w.slice(0, k), z, bold) > max) k--; if (line) out.push(line); line = ''; out.push(w.slice(0, k)); w = w.slice(k); } const t = line ? line + ' ' + w : w; if (width(t, z, bold) > max) { out.push(line); line = w; } else line = t; }
  return [...out, line];
}
const hex = c => [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(' '), f = n => (+n).toFixed(2);

export class Pdf {
  constructor({ landscape, title = '' } = {}) { [this.w, this.h] = landscape ? [842, 595] : [595, 842]; this.title = title; this.pages = []; this.add(); }
  add() { this.pages.push(this.c = []); this.y = 40; return this; }
  text(x, y, s, { size = 9, bold, align, color = '#2b2a2a' } = {}) { const t = plain(s), w = align ? width(t, size, bold) : 0; this.c.push(`BT /${bold ? 'B' : 'R'} ${size} Tf ${hex(color)} rg ${f(x - (align === 'right' ? w : align === 'center' ? w / 2 : 0))} ${f(this.h - y)} Td (${t.replace(/[\\()]/g, '\\$&')}) Tj ET`); return this; }
  rect(x, y, w, h, color) { this.c.push(`${hex(color)} rg ${f(x)} ${f(this.h - y - h)} ${f(w)} ${f(h)} re f`); return this; }
  line(x1, y1, x2, y2, color = '#c9c4c0', w = .6) { this.c.push(`${hex(color)} RG ${w} w ${f(x1)} ${f(this.h - y1)} m ${f(x2)} ${f(this.h - y2)} l S`); return this; }
  logo(x, y, w) { const k = w / 1700, d = p => [...p.matchAll(/([MLCZ])([^MLCZ]*)/g)].map(([, c, v]) => { const n = v.match(/-?[\d.]+/g) || [], q = n.map((a, i) => f(i % 2 ? this.h - y - (a - 80) * k : x + (a - 70) * k)), z = c === 'C' ? 6 : 2, o = []; for (let i = 0; i < q.length; i += z) o.push(q.slice(i, i + z).join(' ') + ' ' + c.toLowerCase()); return c === 'Z' ? 'h' : o.join(' '); }).join(' '); this.c.push(`${hex('#e2571e')} rg ${d(LOGO.arc)} f ${hex('#2b2a2a')} rg ${d(LOGO.letters.join(''))} f*`); return this; }
  // cols: [{n, w, num}] where w is a share of the width. Long tables carry their heading on to each page.
  table(cols, rows, { size = 8, total, x = 40, right = 40, stripe = true } = {}) {
    const span = this.w - x - right, sum = cols.reduce((a, c) => a + (c.w || 1), 0), ws = cols.map(c => span * (c.w || 1) / sum), pad = 4, lh = size * 1.28;
    const row = (cells, o = {}) => {
      const ls = cells.map((v, i) => wrap(cols[i].num && typeof v === 'number' ? v.toLocaleString('en-IN') : v, ws[i] - pad * 2, size, o.bold)), h = Math.max(...ls.map(l => l.length)) * lh + pad * 1.6;
      if (this.y + h > this.h - 46) { this.add(); if (!o.head) head(); }
      if (o.fill) this.rect(x, this.y, span, h, o.fill); let cx = x; ls.forEach((l, i) => { l.forEach((t, j) => this.text(cols[i].num ? cx + ws[i] - pad : cx + pad, this.y + pad * .8 + size + j * lh - 1, t, { size, bold: o.bold, align: cols[i].num ? 'right' : '', color: o.color })); cx += ws[i]; }); this.y += h; this.line(x, this.y, x + span, this.y, '#dcd8d5', .4);
    }, head = () => row(cols.map(c => c.n), { bold: true, fill: '#2b2a2a', color: '#ffffff', head: 1 });
    head(); rows.forEach((r, i) => row(r, { fill: stripe && i % 2 ? '#f6f4f2' : null })); if (total) row(total, { bold: true, fill: '#fdeee2' }); return this;
  }
  bytes() {
    const n = this.pages.length, o = [], add = s => o.push(s); add('<</Type/Catalog/Pages 2 0 R>>'); add(`<</Type/Pages/Count ${n}/Kids[${this.pages.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}]>>`); add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'); add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>'); add(`<</Title(${plain(this.title).replace(/[\\()]/g, '\\$&')})/Producer(May I Help You platform)>>`);
    this.pages.forEach((c, i) => { add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${this.w} ${this.h}]/Resources<</Font<</R 3 0 R/B 4 0 R>>>>/Contents ${7 + i * 2} 0 R>>`); const s = c.join('\n'); add(`<</Length ${s.length}>>stream\n${s}\nendstream`); });
    let s = '%PDF-1.4\n'; const at = o.map((b, i) => { const p = s.length; s += `${i + 1} 0 obj\n${b}\nendobj\n`; return p; }), x = s.length; s += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${at.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${o.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`;
    return Uint8Array.from(s, c => c.charCodeAt(0));
  }
}
