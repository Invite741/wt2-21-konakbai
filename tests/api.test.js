import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from './helpers.js';

describe('JSON endpoints', () => {
  test('GET /api/rooms returns an array of all seed rooms', async () => {
    const res = await request(app).get('/api/rooms').expect(200).expect('Content-Type', /json/);
    assert.ok(Array.isArray(res.body));
    assert.ok(res.body.length >= 8);
  });

  test('filter, search and sort work together', async () => {
    const res = await request(app).get('/api/rooms?type=meeting&q=WIFI&sort=hourlyRate&order=desc').expect(200);
    assert.ok(res.body.length > 1);
    assert.ok(res.body.every((r) => r.type === 'meeting' && r.amenities.includes('wifi')));
    const rates = res.body.map((r) => r.hourlyRate);
    assert.deepEqual(rates, [...rates].sort((a, b) => b - a));
  });

  for (const query of ['sort=password', 'order=up', 'type=castle', 'active=maybe', 'page=0', 'sort=name&sort=floor']) {
    test(`invalid query "${query}" returns 400`, async () => {
      const res = await request(app).get(`/api/rooms?${query}`).expect(400);
      assert.equal(res.body.error, 'ValidationError');
    });
  }

  test('GET /api/rooms/:id returns the room, 404 JSON for an unknown id', async () => {
    const [first] = (await request(app).get('/api/rooms')).body;
    const found = await request(app).get(`/api/rooms/${first.id}`).expect(200);
    assert.deepEqual(found.body, first);
    const missing = await request(app).get('/api/rooms/unknown').expect(404);
    assert.equal(missing.body.error, 'NotFound');
    assert.ok(missing.body.message);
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
