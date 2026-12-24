// Runs only when a test MySQL database is given: TEST_DB_HOST, TEST_DB_PORT, TEST_DB_USER, TEST_DB_PASSWORD, TEST_DB_NAME. The database is emptied.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../server/server.js';
import { restore } from '../server/restore.js';
import { openDb } from '../server/db.js';
const e = process.env, env = { NODE_ENV: 'test', SAMPLE_PASSWORD: 'sample-pass-9', DB_HOST: e.TEST_DB_HOST, DB_PORT: e.TEST_DB_PORT, DB_USER: e.TEST_DB_USER, DB_PASSWORD: e.TEST_DB_PASSWORD, DB_NAME: e.TEST_DB_NAME };
test('MySQL keeps records, allows one server only, and takes a backup back', { skip: !env.DB_HOST }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mihy-')), o = { env, dir, port: 0, withSample: true, say() {}, timers: false, patience: 1000 }, db = await openDb(env, dir, { patience: 1000 }); await db.clear(); await db.close();
  let a = await start(o); const n = Object.keys(a.S.attendance).length, last = a.S.log[Object.keys(a.S.log).sort().at(-1)].h; await assert.rejects(start(o), /Another copy/); const make = name => a.act({ id: 'guest', role: 'passenger', name: 'P', keys: [] }, 'request.new', { ap: 'CJB', type: 'wheel', zone: 'desk', name });
  await Promise.all(['வணக்கம் ஒன்று', 'दो', 'Three'].map(make)); const b = await a.backup(); await make('After'); await a.close(); a = await start(o); const has = x => Object.values(a.S.requests).some(q => q.name === x); assert.equal(Object.keys(a.S.attendance).length, n); assert.ok(has('வணக்கம் ஒன்று') && has('दो') && has('After')); assert.ok(last); await a.close();
  assert.equal(await restore({ env, dir, file: b.name, yes: true, say() {} }), true); a = await start(o); assert.ok(has('Three')); assert.equal(has('After'), false); await a.close(); rmSync(dir, { recursive: true, force: true });
});
