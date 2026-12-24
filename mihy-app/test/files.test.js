import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { sample } from '../public/core/sample.js';
import * as Rep from '../public/core/reports.js';
import { xlsx, csv, parseText, readXlsx } from '../public/core/sheet.js';
import { readVipList, readDate, readTime, SAMPLE_LIST } from '../public/core/viplist.js';
import { at } from '../public/core/time.js';
import { wrap, width } from '../public/core/pdf.js';
const NOW = at('2026-12-24', '12:20'), S = sample(NOW), OUT = process.env.OUT_FILES;

// Every object must sit exactly where the PDF index says it does, or readers reject the file
function sound(b) { const t = Buffer.from(b).toString('latin1'), x = +/startxref\n(\d+)/.exec(t)[1]; assert.equal(t.slice(x, x + 4), 'xref'); [...t.slice(x).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(t.slice(+m[1]).startsWith(`${i + 1} 0 obj\n`))); for (const m of t.matchAll(/<<\/Length (\d+)>>stream\n/g)) assert.equal(t.slice(m.index + m[0].length + +m[1], m.index + m[0].length + +m[1] + 17), '\nendstream\nendobj'); }

test('every report builds for one airport and for all', () => {
  if (OUT) mkdirSync(OUT, { recursive: true });
  for (const k of Object.keys(Rep.REPORTS)) for (const aps of [['CJB'], ['CJB', 'IXM', 'VGA', 'PAT', 'IDR']]) {
    const r = Rep.report(S, k, { aps, from: k === 'attendance' || k === 'grooming' ? '2026-12-23' : '2026-12-01', to: '2026-12-24', m: '2026-11' }, NOW); assert.ok(r.rows.length, k); for (const x of [...r.rows, ...(r.total ? [r.total] : [])]) assert.equal(x.length, r.cols.length, k); assert.ok(!JSON.stringify(r).match(/undefined|NaN|null/), `${k} ${JSON.stringify(r).match(/.{40}(undefined|NaN|null)/)}`);
    const b = Rep.reportPdf(S, r, NOW), head = String.fromCharCode(...b.slice(0, 8)); assert.equal(head, '%PDF-1.4'); sound(b); if (OUT && aps.length === 1) { writeFileSync(`${OUT}/${k}.pdf`, b); writeFileSync(`${OUT}/${k}.xlsx`, Rep.reportXlsx(r)); }
  }
});
test('salary papers', () => {
  const slips = Object.values(S.payslips).filter(p => p.ap === 'CJB' && p.m === '2026-11'); const files = { slip: Rep.slipsPdf(S, slips.slice(0, 2), NOW) }; for (const k of ['wage', 'pf', 'esi']) { const t = Rep.payTable(S, 'CJB', '2026-11', k); assert.equal(t.rows.length, k === 'esi' ? slips.filter(p => p.er.esi).length : slips.length); assert.equal(t.total.length, t.cols.length); files[k] = Rep.reportPdf(S, t, NOW); if (OUT) writeFileSync(`${OUT}/${k}.xlsx`, Rep.reportXlsx(t)); }
  if (OUT) for (const k in files) writeFileSync(`${OUT}/pay-${k}.pdf`, files[k]); assert.equal(Rep.words(21045), 'twenty one thousand forty five'); assert.equal(Rep.words(100000), 'one lakh'); assert.equal(Rep.words(12500340), 'one crore twenty five lakh three hundred forty'); for (const d of Object.values(S.docs)) assert.ok(Rep.docPdf(S, d, NOW).length > 800); assert.ok(Rep.bankCsv(S, '2026-11').split('\r\n').length > 60);
});
test('csv and Excel survive a round trip and cannot carry formulas', async () => {
  const rows = [['Name', 'Note', 'Amount'], ['Asha, "A"', 'line\ntwo', 12.5], ['=1+1', '@cmd', 0], ['தமிழ்', 'हिन्दी <b>&', 7]]; const t = csv(rows); assert.ok(t.includes("'=1+1") && t.includes("'@cmd")); assert.deepEqual(parseText(t)[1], ['Asha, "A"', 'line\ntwo', '12.5']); assert.deepEqual(await readXlsx(xlsx(rows)), rows); assert.deepEqual((await readXlsx(xlsx(rows, { top: ['Title'] })))[1], rows[0]); await assert.rejects(readXlsx(new TextEncoder().encode('not a file, just some text that is long enough')), /not an Excel/);
});
test('VIP lists in many shapes', () => {
  for (const [a, b] of [['24-12-2026', '2026-12-24'], ['24/12/26', '2026-12-24'], ['24 Dec 2026', '2026-12-24'], ['24th December', '2026-12-24'], ['2026-12-24', '2026-12-24'], [46380, '2026-12-24'], ['31-02-2026', null], ['soon', null]]) assert.equal(readDate(a, NOW), b, String(a)); for (const [a, b] of [['10:15', '10:15'], ['1015 hrs', '10:15'], ['10.15', '10:15'], ['2:05 pm', '14:05'], ['12 am', '00:00'], [0.4270833, '10:15'], [1015, '10:15'], ['evening', null], ['25:10', null], ['10', null]]) assert.equal(readTime(a), b, String(a));
  const r = readVipList(SAMPLE_LIST(NOW), { now: NOW }); assert.equal(r.good.length, 3); assert.equal(r.bad.length, 1); assert.match(r.bad[0].why, /evening/); assert.equal(r.good[1].dir, 'departure'); const p = readVipList(parseText('Sl\tName of VIP\tDesignation\tFlt No\tETA\n1\tShri A B\tMD\t6E1\t0930\n2\t\t\t\t'), { now: NOW, date: '2026-12-25' }); assert.deepEqual(p.good.map(x => [x.name, x.time, x.date, x.flight]), [['Shri A B', '09:30', '2026-12-25', '6E1']]); assert.match(readVipList([['a', 'b'], ['c', 'd']]).error, /headings/);
});
test('text wraps inside its column', () => { for (const l of wrap('A verylongunbrokenwordthatmustbecut into several parts', 60, 9)) assert.ok(width(l, 9) <= 60.01, l); });
