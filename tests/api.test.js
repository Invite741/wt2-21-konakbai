import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, pool, resetDatabase, UNKNOWN_ID, validApiRoom } from './helpers.js';

const seedRoom = async (name) => (await pool.query('SELECT id FROM rooms WHERE name = $1', [name])).rows[0].id;

describe('rooms API', () => {
  beforeEach(resetDatabase);

  test('GET /api/rooms returns data and meta', async () => {
    const res = await request(app).get('/api/rooms?limit=5&page=2').expect(200).expect('Content-Type', /json/);
    assert.equal(res.body.data.length, 5);
    assert.deepEqual(res.body.meta, { page: 2, limit: 5, total: 12 });
    const beyond = await request(app).get('/api/rooms?limit=5&page=9').expect(200);
    assert.deepEqual(beyond.body, { data: [], meta: { page: 9, limit: 5, total: 12 } });
  });

  test('filter, search and sort work together', async () => {
    const res = await request(app).get('/api/rooms?type=meeting&q=WIFI&sort=hourlyRate&order=desc').expect(200);
    assert.ok(res.body.data.length > 1);
    assert.ok(res.body.data.every((r) => r.type === 'meeting' && r.amenities.includes('wifi')));
    const rates = res.body.data.map((r) => r.hourlyRate);
    assert.deepEqual(rates, [...rates].sort((a, b) => b - a));
  });

  test('search treats wildcards and SQL as plain text', async () => {
    for (const q of ['%', '_', "' OR 1=1 --", "'; DROP TABLE rooms; --"]) {
      const res = await request(app).get('/api/rooms').query({ q }).expect(200);
      assert.equal(res.body.meta.total, 0, q);
    }
    await request(app).get('/api/rooms').query({ sort: 'name; DROP TABLE rooms' }).expect(400);
  });

  for (const query of ['sort=password', 'order=up', 'type=castle', 'active=maybe', 'page=0', 'limit=51', 'sort=name&sort=floor']) {
    test(`invalid query "${query}" returns 400`, async () => {
      const res = await request(app).get(`/api/rooms?${query}`).expect(400);
      assert.equal(res.body.error, 'ValidationError');
    });
  }

  test('GET /api/rooms/:id returns the room with its bookings, 404 and 400', async () => {
    const res = await request(app).get(`/api/rooms/${await seedRoom('Alatau Boardroom')}`).expect(200);
    assert.equal(res.body.bookings.length, 3);
    assert.ok(res.body.amenities.includes('projector'));
    const empty = await request(app).get(`/api/rooms/${await seedRoom('Focus Booth 2')}`).expect(200);
    assert.deepEqual(empty.body.bookings, []);
    const missing = await request(app).get(`/api/rooms/${UNKNOWN_ID}`).expect(404);
    assert.equal(missing.body.error, 'NotFound');
    const bad = await request(app).get('/api/rooms/abc').expect(400);
    assert.ok(!bad.text.includes('uuid'), 'the database message must stay on the server');
  });

  test('POST creates a room with a Location header', async () => {
    const res = await request(app).post('/api/rooms').send(validApiRoom).expect(201);
    assert.equal(res.headers.location, `/api/rooms/${res.body.id}`);
    assert.deepEqual(res.body.amenities, ['wifi', 'whiteboard']);
    await request(app).get(res.headers.location).expect(200);
  });

  test('POST rejects invalid data with 400 and a duplicate name with 409', async () => {
    const invalid = await request(app).post('/api/rooms').send({ ...validApiRoom, capacity: 0, isActive: 'maybe' }).expect(400);
    assert.deepEqual(Object.keys(invalid.body.fields).sort(), ['capacity', 'isActive']);
    await request(app).post('/api/rooms').set('Content-Type', 'application/json').send('{broken').expect(400);
    const duplicate = await request(app).post('/api/rooms').send({ ...validApiRoom, name: 'ALATAU boardroom' }).expect(409);
    assert.ok(duplicate.body.fields.name);
  });

  test('PUT replaces the editable fields; 400, 404 and 409', async () => {
    const { body: room } = await request(app).post('/api/rooms').send(validApiRoom).expect(201);
    const url = `/api/rooms/${room.id}`;
    const res = await request(app).put(url).send({ ...validApiRoom, capacity: 9, amenities: ['coffee'] }).expect(200);
    assert.equal(res.body.capacity, 9);
    assert.deepEqual(res.body.amenities, ['coffee']);
    await request(app).put(url).send({ name: 'Only a name' }).expect(400);
    await request(app).put(url).send({ ...validApiRoom, name: 'Alatau Boardroom' }).expect(409);
    await request(app).put(`/api/rooms/${UNKNOWN_ID}`).send(validApiRoom).expect(404);
  });

  test('DELETE: 204, then 404; 409 for a room with bookings', async () => {
    const { body: room } = await request(app).post('/api/rooms').send(validApiRoom).expect(201);
    await request(app).delete(`/api/rooms/${room.id}`).expect(204);
    await request(app).delete(`/api/rooms/${room.id}`).expect(404);
    const res = await request(app).delete(`/api/rooms/${await seedRoom('Alatau Boardroom')}`).expect(409);
    assert.equal(res.body.error, 'Conflict');
  });

  test('CHECK constraints protect the data without the application', async () => {
    const insert = (type, capacity, rate) => pool.query(
      "INSERT INTO rooms (name, type, capacity, hourly_rate, floor) VALUES ('Raw', $1, $2, $3, 1)",
      [type, capacity, rate],
    );
    await assert.rejects(insert('meeting', 5, -1), { code: '23514' });
    await assert.rejects(insert('phone-booth', 5, 1000), { code: '23514' });
  });

  test('report: revenue per room, date range and 400', async () => {
    const all = await request(app).get('/api/reports/room-usage').expect(200);
    assert.equal(all.body.data.length, 12);
    const alatau = all.body.data.find((r) => r.name === 'Alatau Boardroom');
    assert.deepEqual([alatau.bookings, alatau.bookedHours, alatau.revenue], [2, 5, 51680]);
    const day = await request(app).get('/api/reports/room-usage?from=2026-12-05&to=2026-12-05').expect(200);
    assert.equal(day.body.data.reduce((sum, r) => sum + r.bookings, 0), 1);
    await request(app).get('/api/reports/room-usage?from=2026-13-01').expect(400);
    await request(app).get('/api/reports/room-usage?from=2026-12-05&to=2026-12-01').expect(400);
  });

  test('unknown /api path returns JSON 404', async () => {
    const res = await request(app).get('/api/nope').expect(404).expect('Content-Type', /json/);
    assert.equal(res.body.error, 'NotFound');
  });

  test('GET /api/calculate returns the A1 result or 400', async () => {
    const ok = await request(app)
      .get('/api/calculate?hourlyRate=2000&startTime=16:00&endTime=19:30&memberType=member&projector=yes').expect(200);
    assert.equal(ok.body.result.total, 7240);
    const bad = await request(app).get('/api/calculate?hourlyRate=abc').expect(400);
    assert.ok(bad.body.fields.hourlyRate);
  });
});
