import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, pool, resetDatabase, UNKNOWN_ID } from './helpers.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function futureDay() {
  for (let days = 30; ; days += 1) {
    const date = new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
    if (!/-(01-01|12-16)$/.test(date)) return date;
  }
}

function nextIndependenceDay() {
  const year = new Date().getUTCFullYear();
  const date = `${year}-12-16`;
  return Date.parse(date) > Date.now() ? date : `${year + 1}-12-16`;
}

const day = futureDay();
const booking = (from, to, data = {}) => ({
  userEmail: 'Test@Example.com',
  startsAt: `${day}T${from}:00+05:00`,
  endsAt: `${day}T${to}:00+05:00`,
  memberType: 'member',
  projector: true,
  ...data,
});

describe('bookings', () => {
  let roomId;
  let url;
  const post = (data) => request(app).post(url).send(data);
  const state = async () => (await pool.query(
    'SELECT bookings_count, (SELECT count(*)::int FROM bookings WHERE room_id = r.id) AS saved FROM rooms r WHERE id = $1',
    [roomId],
  )).rows[0];

  beforeEach(async () => {
    await resetDatabase();
    roomId = (await pool.query("SELECT id FROM rooms WHERE name = 'Open Space Alpha'")).rows[0].id;
    url = `/api/rooms/${roomId}/bookings`;
  });

  test('a booking is priced by the A1 calculator and changes both tables', async () => {
    const res = await post(booking('10:00', '12:00')).expect(201);
    assert.equal(res.body.totalPrice, 4840);
    assert.equal(res.body.userEmail, 'test@example.com');
    assert.deepEqual(await state(), { bookings_count: 1, saved: 1 });
    const list = await request(app).get(url).expect(200);
    assert.deepEqual(list.body, [res.body]);
  });

  test('overlapping time returns 409, adjacent time is allowed', async () => {
    await post(booking('10:00', '12:00')).expect(201);
    await post(booking('11:00', '13:00')).expect(409);
    await post(booking('09:00', '14:00')).expect(409);
    await post(booking('12:00', '13:00')).expect(201);
    assert.deepEqual(await state(), { bookings_count: 2, saved: 2 });
  });

  test('five simultaneous requests for one time: only one booking is saved', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => post(booking('10:00', '12:00'))));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
    assert.deepEqual(await state(), { bookings_count: 1, saved: 1 });
  });

  test('when the second statement fails, the booking is rolled back', async (t) => {
    t.mock.method(console, 'error', () => {});
    await pool.query('UPDATE rooms SET bookings_count = 2147483647 WHERE id = $1', [roomId]);
    await post(booking('10:00', '12:00')).expect(500);
    assert.deepEqual(await state(), { bookings_count: 2147483647, saved: 0 });
  });

  test('the space is closed on a public holiday', async () => {
    const holiday = nextIndependenceDay();
    const res = await post(booking('10:00', '12:00', {
      startsAt: `${holiday}T10:00:00+05:00`, endsAt: `${holiday}T12:00:00+05:00`,
    })).expect(409);
    assert.match(res.body.message, /Independence Day/);
  });

  test('an inactive room cannot be booked', async () => {
    await pool.query('UPDATE rooms SET is_active = false WHERE id = $1', [roomId]);
    await post(booking('10:00', '12:00')).expect(409);
  });

  const invalid = {
    'end before start': booking('12:00', '10:00'),
    'shorter than 1 hour': booking('10:00', '10:30'),
    'crosses midnight in Almaty': booking('23:00', '23:00', { endsAt: `${day}T20:00:00Z` }),
    'in the past': booking('10:00', '12:00', { startsAt: '2020-01-10T10:00:00+05:00', endsAt: '2020-01-10T12:00:00+05:00' }),
    'more than a year ahead': booking('10:00', '12:00', { startsAt: '2199-01-10T10:00:00+05:00', endsAt: '2199-01-10T12:00:00+05:00' }),
    'impossible date': booking('10:00', '12:00', { startsAt: '2027-02-30T10:00:00+05:00' }),
    'no time zone': booking('10:00', '12:00', { startsAt: `${day}T10:00:00` }),
    'bad email': booking('10:00', '12:00', { userEmail: 'nobody' }),
    'unknown member type': booking('10:00', '12:00', { memberType: 'vip' }),
  };
  for (const [name, data] of Object.entries(invalid)) {
    test(`invalid booking returns 400: ${name}`, async () => {
      const res = await post(data).expect(400);
      assert.ok(Object.keys(res.body.fields).length > 0);
    });
  }

  test('unknown room returns 404, bad id returns 400', async () => {
    const data = booking('10:00', '12:00');
    await request(app).post(`/api/rooms/${UNKNOWN_ID}/bookings`).send(data).expect(404);
    await request(app).get(`/api/rooms/${UNKNOWN_ID}/bookings`).expect(404);
    await request(app).get('/api/rooms/abc/bookings').expect(400);
  });
});
