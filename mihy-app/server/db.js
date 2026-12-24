// One table holds every record. SQLite is the default; MySQL is used when DB_HOST is set.
// Only one copy of the server may write at a time, so each kind of database takes a lock when it opens.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const wait = ms => new Promise(r => setTimeout(r, ms)), at = d => Math.round(d?.t || 0) || 0, stampOf = d => typeof d?.t === 'number' ? at(d) : 0;
// ops: [kind, id, record or null to remove]
async function sqlite(dir, patience) {
  const { DatabaseSync } = await import('node:sqlite'); mkdirSync(dir, { recursive: true }); let db; const until = Date.now() + patience;
  for (;;) { try { db = new DatabaseSync(join(dir, 'mihy.db')); db.exec('PRAGMA busy_timeout=500; PRAGMA locking_mode=EXCLUSIVE; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; BEGIN EXCLUSIVE; CREATE TABLE IF NOT EXISTS rec (kind TEXT NOT NULL, id TEXT NOT NULL, t INTEGER NOT NULL DEFAULT 0, json TEXT NOT NULL, PRIMARY KEY (kind, id)) WITHOUT ROWID; COMMIT'); break; } catch (e) { try { db?.close(); } catch {} if (Date.now() > until) throw new Error(`The database is in use by another copy of the server, or cannot be opened: ${e.message}`); await wait(1000); } }
  const put = db.prepare('INSERT INTO rec (kind, id, t, json) VALUES (?, ?, ?, ?) ON CONFLICT (kind, id) DO UPDATE SET t = excluded.t, json = excluded.json'), del = db.prepare('DELETE FROM rec WHERE kind = ? AND id = ?');
  return {
    name: 'SQLite',
    async write(ops) { db.exec('BEGIN'); try { for (const [k, id, d] of ops) d == null ? del.run(k, id) : put.run(k, id, stampOf(d), JSON.stringify(d)); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
    async *read(since = 0) { for (const r of db.prepare("SELECT kind, id, json FROM rec WHERE kind <> 'log' OR t >= ? ORDER BY kind, id").iterate(since)) yield [r.kind, r.id, r.json]; },
    async clear() { db.exec('DELETE FROM rec'); }, async close() { db.close(); },
  };
}
async function mysql(env, patience, lost) {
  const m = (await import('mysql2/promise')).default, o = { host: env.DB_HOST, port: +(env.DB_PORT || 3306), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME, charset: 'utf8mb4', enableKeepAlive: true };
  const lock = await m.createConnection(o), [[g]] = await lock.query('SELECT GET_LOCK(?, ?) AS ok', [`mihy-${env.DB_NAME}`, Math.ceil(patience / 1000)]); if (!g.ok) { await lock.end(); throw new Error('Another copy of the server is using this database.'); }
  let closing; const gone = e => { if (!closing) lost(e); }; lock.on('error', gone); const beat = setInterval(() => lock.query('SELECT 1').catch(gone), 60000); beat.unref();
  const pool = m.createPool({ ...o, connectionLimit: 3 }); await pool.query('CREATE TABLE IF NOT EXISTS rec (kind VARCHAR(24) NOT NULL, id VARCHAR(160) NOT NULL, t BIGINT NOT NULL DEFAULT 0, json LONGTEXT NOT NULL, PRIMARY KEY (kind, id), KEY t (kind, t)) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin');
  let queue = Promise.resolve(); const inTurn = f => { const p = queue.then(f); queue = p.catch(() => {}); return p; };
  return {
    name: 'MySQL',
    write: ops => inTurn(async () => { const c = await pool.getConnection(); try { await c.beginTransaction(); for (const [k, id, d] of ops) d == null ? await c.query('DELETE FROM rec WHERE kind = ? AND id = ?', [k, id]) : await c.query('INSERT INTO rec (kind, id, t, json) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE t = VALUES(t), json = VALUES(json)', [k, id, stampOf(d), JSON.stringify(d)]); await c.commit(); } catch (e) { await c.rollback().catch(() => {}); throw e; } finally { c.release(); } }),
    async *read(since = 0) { const [kinds] = await pool.query('SELECT DISTINCT kind FROM rec ORDER BY kind'); for (const { kind } of kinds) { let last = ''; for (;;) { const [rows] = await pool.query(`SELECT id, json FROM rec WHERE kind = ? AND id > ?${kind === 'log' ? ' AND t >= ?' : ''} ORDER BY id LIMIT 2000`, kind === 'log' ? [kind, last, since] : [kind, last]); for (const r of rows) yield [kind, r.id, r.json]; if (rows.length < 2000) break; last = rows.at(-1).id; } } },
    clear: () => inTurn(() => pool.query('DELETE FROM rec')), async close() { closing = true; clearInterval(beat); await queue; await pool.end(); await lock.end(); },
  };
}
export const openDb = (env, dir, { patience = 25000, lost = () => process.exit(1) } = {}) => env.DB_HOST ? mysql(env, patience, lost) : sqlite(dir, patience);
