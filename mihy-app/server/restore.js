// Puts a backup back: node server/restore.js mihy-20260101-020000.jsonl.gz --yes      Stop the server first.
import { existsSync, readdirSync, copyFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.js';
import { readBackup, makeBackup, list } from './backup.js';
export async function restore({ env = process.env, dir = env.DATA_DIR || join(dirname(fileURLToPath(import.meta.url)), '../data'), file, yes, say = console.log, patience = 3000 }) {
  const copies = join(dir, 'backups'); if (!file) { say('Choose a backup to put back:'); for (const b of list(copies)) say(`  ${b.name}   ${(b.size / 1048576).toFixed(1)} MB`); return false; }
  const path = existsSync(file) ? resolve(file) : join(copies, file); if (!existsSync(path)) throw new Error(`There is no backup at ${path}`); const r = await readBackup(path); say(`This backup was made on ${new Date(r.t).toString()} and holds ${r.records} records. It is complete.`); if (!yes) { say('Nothing has changed. Add --yes to replace all present records with this backup.'); return false; }
  const db = await openDb(env, dir, { patience }); try { const ids = existsSync(join(dir, 'files')) ? readdirSync(join(dir, 'files')) : [], safe = await makeBackup(db, dir, ids); say(`The present records were saved first as ${safe.name}`); await db.clear(); let ops = [], n = 0; await readBackup(path, async (k, id, d) => { ops.push([k, id, d]); n++; if (ops.length >= 2000) { await db.write(ops); ops = []; } }); await db.write(ops); mkdirSync(join(dir, 'files'), { recursive: true }); const fb = join(copies, 'files'); let f = 0; if (existsSync(fb)) for (const x of readdirSync(fb)) if (!existsSync(join(dir, 'files', x))) { copyFileSync(join(fb, x), join(dir, 'files', x)); f++; } say(`Done. ${n} records and ${f} missing files are back. Start the server again. Everyone signs in again.`); return true; } finally { await db.close(); }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) restore({ file: process.argv.slice(2).find(a => !a.startsWith('--')), yes: process.argv.includes('--yes') }).catch(e => { console.error(e.message); process.exit(1); });
