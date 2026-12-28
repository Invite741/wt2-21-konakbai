import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, pool, resetDatabase, UNKNOWN_ID, validRoom } from './helpers.js';

const post = (url, data) => request(app).post(url).type('form').send(data);
const createRoom = async (data = {}) => {
  const res = await post('/rooms', { ...validRoom, ...data }).expect(303);
  return res.headers.location.split('?')[0];
};

describe('pages', () => {
  beforeEach(resetDatabase);

  for (const url of ['/', '/about', '/rooms', '/rooms/new', '/calculator']) {
    test(`GET ${url} returns 200 with the personal footer`, async () => {
      const res = await request(app).get(url).expect(200).expect('Content-Type', /html/);
      assert.match(res.text, /Konakbai Yerassyl/);
      assert.match(res.text, /252721/);
    });
  }

  test('create redirects with 303, shows a message and is written to the database', async () => {
    const res = await post('/rooms', validRoom).expect(303);
    assert.match(res.headers.location, /^\/rooms\/[0-9a-f-]{36}\?msg=created$/);
    const page = await request(app).get(res.headers.location).expect(200);
    assert.match(page.text, /Room created/);
    const { rows } = await pool.query("SELECT capacity, hourly_rate FROM rooms WHERE name = 'Test Room'");
    assert.deepEqual(rows, [{ capacity: 6, hourly_rate: '2500.50' }]);
    assert.match(page.text, /wifi<\/span><span class="tag">whiteboard/);
  });

  test('invalid create returns 400 and keeps the entered values', async () => {
    const res = await post('/rooms', { ...validRoom, capacity: '99' }).expect(400);
    assert.match(res.text, /Capacity must be at most 50/);
    assert.match(res.text, /value="Test Room"/);
    assert.match(res.text, /value="99"/);
  });

  test('update and delete work and redirect with 303', async () => {
    const url = await createRoom();
    await request(app).get(`${url}/edit`).expect(200);
    await post(url, { ...validRoom, name: 'Renamed Room' }).expect(303).expect('Location', `${url}?msg=updated`);
    assert.match((await request(app).get(url)).text, /Renamed Room/);
    const invalid = await post(url, { ...validRoom, name: 'x' }).expect(400);
    assert.match(invalid.text, new RegExp(`action="${url}"`));
    await post(`${url}/delete`).expect(303).expect('Location', '/rooms?msg=deleted');
    await request(app).get(url).expect(404);
  });

  test('every /:id route returns 404 for an unknown id', async () => {
    await request(app).get(`/rooms/${UNKNOWN_ID}`).expect(404).expect('Content-Type', /html/);
    await request(app).get(`/rooms/${UNKNOWN_ID}/edit`).expect(404);
    await post(`/rooms/${UNKNOWN_ID}`, validRoom).expect(404);
    await post(`/rooms/${UNKNOWN_ID}/delete`).expect(404);
  });

  test('an id that is not a UUID returns a 400 page', async () => {
    const res = await request(app).get('/rooms/unknown').expect(400).expect('Content-Type', /html/);
    assert.match(res.text, /invalid format/);
    assert.ok(!res.text.includes('uuid'));
  });

  test('a room with bookings cannot be deleted from the page', async () => {
    const { rows } = await pool.query('SELECT room_id FROM bookings LIMIT 1');
    const res = await post(`/rooms/${rows[0].room_id}/delete`).expect(409);
    assert.match(res.text, /cannot be deleted/);
  });

  test('duplicate name returns 409 in the form, saving under its own name is allowed', async () => {
    const url = await createRoom();
    const res = await post('/rooms', { ...validRoom, name: 'TEST room' }).expect(409);
    assert.match(res.text, /already exists/);
    await post(url, validRoom).expect(303);
  });

  test('two simultaneous creates with one name: only one succeeds', async () => {
    const results = await Promise.all([post('/rooms', validRoom), post('/rooms', validRoom)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [303, 409]);
  });

  test('phone booth for more than 4 people returns 400', async () => {
    const res = await post('/rooms', { ...validRoom, type: 'phone-booth', capacity: '5' }).expect(400);
    assert.match(res.text, /at most 4 people/);
  });

  test('user input is escaped', async () => {
    const url = await createRoom({ name: '<script>alert(1)</script>' });
    for (const page of [url, `${url}/edit`, '/rooms?q=script']) {
      const { text } = await request(app).get(page).expect(200);
      assert.ok(!text.includes('<script>alert(1)'));
      assert.match(text, /&lt;script&gt;/);
    }
  });

  test('list rejects invalid sort and keeps filters in pagination links', async () => {
    await request(app).get('/rooms?sort=hack').expect(400);
    const res = await request(app).get('/rooms?active=true&limit=3&sort=floor&order=desc').expect(200);
    assert.match(res.text, /active=true&amp;sort=floor&amp;order=desc&amp;limit=3&amp;page=2/);
    assert.match(res.text, /<option value="floor" selected>/);
  });

  test('calculator page: result, and 400 with the form for invalid input', async () => {
    const query = 'startTime=16:00&endTime=19:30&memberType=member&projector=yes';
    const ok = await request(app).get(`/calculator?hourlyRate=2000&${query}`).expect(200);
    assert.match(ok.text, /7,240 KZT/);
    const bad = await request(app).get(`/calculator?hourlyRate=1&${query}`).expect(400);
    assert.match(bad.text, /Hourly rate must be between/);
    assert.match(bad.text, /<form/);
  });

  test('unknown page is a 404 page and unknown msg shows nothing', async () => {
    const res = await request(app).get('/nope').expect(404);
    assert.match(res.text, /Page not found/);
    assert.ok(!(await request(app).get('/rooms?msg=constructor')).text.includes('class="flash"'));
  });

  test('a database failure gives a generic 500 without details', async (t) => {
    t.mock.method(console, 'error', () => {});
    await pool.query('ALTER TABLE rooms RENAME COLUMN floor TO level');
    const page = await request(app).get('/rooms').expect(500);
    assert.match(page.text, /Something went wrong/);
    assert.ok(!page.text.includes('column'));
    const api = await request(app).get('/api/rooms').expect(500);
    assert.equal(api.body.error, 'InternalServerError');
    assert.ok(!api.text.includes('column'));
  });
});
