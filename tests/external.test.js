import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { answerWithHolidays, app, clearMemoryCache, pool, resetDatabase, setUpstream, upstream } from './helpers.js';

const get = (query = '') => request(app).get(`/api/external/holidays${query}`);

describe('external API', () => {
  beforeEach(async () => {
    await resetDatabase();
    clearMemoryCache();
    upstream.calls = 0;
    setUpstream(answerWithHolidays);
  });

  test('returns only the needed fields and computed values', async () => {
    const res = await get('?year=2027&country=kz').expect(200);
    assert.deepEqual(res.body.meta, { country: 'KZ', year: 2027, total: 2, source: 'api' });
    assert.deepEqual(Object.keys(res.body.data[0]), ['date', 'name', 'localName', 'weekday', 'daysLeft']);
    assert.equal(res.body.data[0].weekday, 'Friday');
  });

  test('the second call uses memory, a restarted server uses the table', async () => {
    await get('?year=2027').expect(200);
    assert.equal((await get('?year=2027')).body.meta.source, 'memory');
    clearMemoryCache();
    assert.equal((await get('?year=2027')).body.meta.source, 'database');
    assert.equal(upstream.calls, 1);
  });

  test('an expired entry is loaded again', async () => {
    await get('?year=2027').expect(200);
    clearMemoryCache();
    await pool.query("UPDATE api_cache SET fetched_at = now() - interval '2 days'");
    assert.equal((await get('?year=2027')).body.meta.source, 'api');
  });

  test('invalid input returns 400 before the API is called', async () => {
    for (const query of ['?year=abc', '?year=1900', '?country=KAZ', '?country=1Z']) await get(query).expect(400);
    assert.equal(upstream.calls, 0);
  });

  const failures = {
    'not found is 404': [404, (req, res) => { res.statusCode = 404; res.end('{}'); }],
    'an empty list is 404': [404, (req, res) => res.end('[]')],
    'upstream 500 is 502': [502, (req, res) => { res.statusCode = 500; res.end('oops'); }],
    'invalid JSON is 502': [502, (req, res) => res.end('<html>')],
    'a closed connection is 502': [502, (req, res) => req.socket.destroy()],
    'no answer is 504': [504, () => {}],
  };
  for (const [name, [status, handler]] of Object.entries(failures)) {
    test(name, async (t) => {
      t.mock.method(console, 'error', () => {});
      setUpstream(handler);
      const res = await get('?year=2027').expect(status);
      assert.ok(res.body.message);
      assert.equal((await pool.query('SELECT 1 FROM api_cache')).rowCount, 0, 'errors are not cached');
    });
  }

  test('GET /api/rooms/:id?include=external adds the next closed days', async () => {
    const { rows } = await pool.query('SELECT id FROM rooms LIMIT 1');
    const res = await request(app).get(`/api/rooms/${rows[0].id}?include=external`).expect(200);
    assert.ok(res.body.external.nextClosedDays.length >= 2);
    assert.ok(res.body.external.nextClosedDays.every((h) => h.daysLeft >= 0));
    await request(app).get(`/api/rooms/${rows[0].id}?include=all`).expect(400);
  });
});
