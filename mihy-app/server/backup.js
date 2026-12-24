// A backup is one compressed file: a heading, one line for each record, then the count and a fingerprint of everything above it.
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, statSync, unlinkSync, renameSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createGzip, createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
export const NAME = /^mihy-\d{8}-\d{6}\.jsonl\.gz$/, KEEP = 14;
export const chainOf = (prev, d) => createHash('sha256').update(prev + JSON.stringify({ ...d, h: undefined })).digest('hex');
export const list = dir => existsSync(dir) ? readdirSync(dir).filter(n => NAME.test(n)).sort().reverse().map(name => { const s = statSync(join(dir, name)); return { name, size: s.size, t: s.mtimeMs }; }) : [];

// Reads a backup from start to end. Throws if a line is missing, changed or if the activity log was edited.
export async function readBackup(file, each = async () => {}) {
  const lines = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity }), hash = createHash('sha256'); let n = 0, head, end, prev = '', logs = 0;
  for await (const l of lines) { if (end) throw new Error('There is text after the end of the backup.'); const o = JSON.parse(l); if (!head) { if (o.mihy !== 2) throw new Error('This is not a backup of the May I Help You platform.'); head = o; hash.update(l + '\n'); continue; } if (o.end) { end = o; continue; } hash.update(l + '\n'); n++; const [k, id, d] = o; if (k === 'log' && d.h) { if (chainOf(prev, d) !== d.h) throw new Error(`The activity log was changed at line ${id}.`); prev = d.h; logs++; } await each(k, id, d); }
  if (!end || end.end !== n || end.sha !== hash.digest('hex')) throw new Error('This backup is not complete.'); return { t: head.t, records: n, logs };
}
export async function makeBackup(db, dir, files, now = Date.now()) {
  const out = join(dir, 'backups'); mkdirSync(out, { recursive: true }); const p = new Date(now).toISOString().replace(/[-:]/g, ''), name = `mihy-${p.slice(0, 8)}-${p.slice(9, 15)}.jsonl.gz`, tmp = join(out, `${name}.part`), z = createGzip(), w = createWriteStream(tmp), hash = createHash('sha256'); z.pipe(w); let n = 0;
  const line = async (s, count = true) => { if (count) hash.update(s + '\n'); if (!z.write(s + '\n')) await once(z, 'drain'); };
  await line(JSON.stringify({ mihy: 2, t: now })); for await (const [k, id, json] of db.read()) { if (k === '_session') continue; await line(`[${JSON.stringify(k)},${JSON.stringify(id)},${json}]`); n++; }
  await line(JSON.stringify({ end: n, sha: hash.digest('hex') }), false); z.end(); await once(w, 'close'); const r = await readBackup(tmp); renameSync(tmp, join(out, name));
  // Photos and papers never change once saved, so each is copied once
  const src = join(dir, 'files'), dst = join(out, 'files'); mkdirSync(dst, { recursive: true }); if (existsSync(src)) for (const f of files) if (existsSync(join(src, f)) && !existsSync(join(dst, f))) copyFileSync(join(src, f), join(dst, f));
  for (const f of readdirSync(dst)) if (!files.includes(f) && now - statSync(join(dst, f)).mtimeMs > 30 * 864e5) unlinkSync(join(dst, f));
  for (const b of list(out).slice(KEEP)) unlinkSync(join(out, b.name)); return { name, size: statSync(join(out, name)).size, t: now, ...r };
}
