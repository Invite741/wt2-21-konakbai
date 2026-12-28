import { after } from 'node:test';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { createDatabaseIfMissing, runSqlFiles } from '../db/setup.js';

if (!process.env.DATABASE_URL) throw new Error('Tests need DATABASE_URL (copy .env.example to .env)');

const testUrl = new URL(process.env.DATABASE_URL);
const testDatabase = `coworking_test_${process.pid}`;
const adminUrl = new URL(testUrl);
adminUrl.pathname = '/postgres';
testUrl.pathname = `/${testDatabase}`;

const stub = createServer((req, res) => stubHandler(req, res)).listen(0, '127.0.0.1');
await once(stub, 'listening');
let stubHandler;
export const upstream = { calls: 0 };

const HOLIDAYS = [
  { date: '01-01', name: "New Year's Day", localName: 'Жаңа жыл' },
  { date: '12-16', name: 'Independence Day', localName: 'Тәуелсіздік күні' },
];

export function answerWithHolidays(req, res) {
  upstream.calls += 1;
  const [year, country] = req.url.split('/').slice(-2);
  const body = HOLIDAYS.map((h) => ({ ...h, date: `${year}-${h.date}`, countryCode: country, global: true, types: ['Public'] }));
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export const setUpstream = (handler) => {
  stubHandler = handler;
};
setUpstream(answerWithHolidays);

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl.href;
process.env.NAGER_BASE_URL = `http://127.0.0.1:${stub.address().port}`;
process.env.EXTERNAL_TIMEOUT_MS = '1000';
process.env.HISTORY_FILE = path.join(await mkdtemp(path.join(os.tmpdir(), 'wt2-a3-')), 'history.json');

await createDatabaseIfMissing(testUrl.href);
await runSqlFiles(testUrl.href);

// Modules that read the environment are imported only after it has been changed above.
export const { pool, withTransaction } = await import('../db/pool.js');
export const { clearMemoryCache } = await import('../services/nager.client.js');
export const { default: app } = await import('../app.js');

const seed = await readFile(new URL('../db/seed.sql', import.meta.url), 'utf8');

export const resetDatabase = () => withTransaction(async (db) => {
  await db.query('SET LOCAL synchronous_commit = off');
  await db.query('DELETE FROM bookings; DELETE FROM room_amenities; DELETE FROM amenities; DELETE FROM rooms; DELETE FROM api_cache');
  await db.query(seed);
});

after(async () => {
  stub.closeAllConnections();
  stub.close();
  await pool.end();
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${pg.escapeIdentifier(testDatabase)} WITH (FORCE)`);
  await admin.end();
});

export const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

export const validRoom = {
  name: 'Test Room',
  type: 'meeting',
  capacity: '6',
  hourlyRate: '2500.50',
  floor: '2',
  amenities: ['wifi', 'whiteboard'],
  description: 'Created by a test',
  isActive: 'true',
};

export const validApiRoom = { ...validRoom, capacity: 6, hourlyRate: 2500, floor: 2, isActive: true };
