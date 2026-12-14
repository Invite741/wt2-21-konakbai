// Integration tests: start the real server on a free port with a temporary history file.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.js';
import { createStorage } from '../lib/storage.js';

let dir;
let base;
let app;

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'wt2-a1-'));
  app = createApp({ storage: createStorage(path.join(dir, 'history.json')) });
  await app.storage.init();
  await new Promise((resolve) => app.server.listen(0, resolve));
  base = `http://localhost:${app.server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => app.server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

const form = (fields) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(fields).toString(),
});

test('GET / returns the form as HTML', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html; charset=utf-8/);
  const html = await res.text();
  assert.match(html, /<form/);
  assert.doesNotMatch(html, /\{\{/); // every template token was replaced
});

test('GET /style.css returns text/css', async () => {
  const res = await fetch(`${base}/style.css`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/css/);
});

test('GET /api/calculate returns the result and stores it', async () => {
  await fetch(`${base}/api/history`, { method: 'DELETE' });
  const res = await fetch(`${base}/api/calculate?hourlyRate=2000&startTime=10:00&endTime=12:00&memberType=member&projector=yes`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /application\/json/);
  const body = await res.json();
  assert.equal(body.result.total, 4840);
  assert.deepEqual(body.input, { hourlyRate: 2000, startTime: '10:00', endTime: '12:00', memberType: 'member', projector: true });
  assert.ok(body.calculatedAt);

  const history = await (await fetch(`${base}/api/history`)).json();
  assert.equal(history.length, 1);
  assert.equal(history[0].result.total, 4840);
});

test('GET /api/calculate with invalid input returns 400 with all field errors', async () => {
  const res = await fetch(`${base}/api/calculate?hourlyRate=&startTime=10:00&endTime=10:30&memberType=vip`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error, 'ValidationError');
  assert.deepEqual(Object.keys(body.details).sort(), ['endTime', 'hourlyRate', 'memberType', 'projector']);
});

test('POST /calculate with valid form returns the result page', async () => {
  const res = await fetch(`${base}/calculate`, form({ hourlyRate: '3000', startTime: '17:00', endTime: '20:00', memberType: 'guest', projector: 'no' }));
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /9,600 KZT/);
  assert.match(html, /Calculate again/);
  assert.match(html, /Last 10 calculations/);
});

test('POST /calculate with invalid form returns 400 and keeps the entered values', async () => {
  const res = await fetch(`${base}/calculate`, form({ hourlyRate: '50', startTime: '<b>x</b>', endTime: '12:00', memberType: 'member', projector: 'yes' }));
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.match(html, /value="50"/);
  assert.match(html, /value="&lt;b&gt;x&lt;\/b&gt;"/); // escaped, not executed
  assert.match(html, /<option value="member" selected>/);
  assert.match(html, /between 100 and 100000 KZT/);
});

test('POST /calculate with a body over 10 KB returns 413', async () => {
  const res = await fetch(`${base}/calculate`, form({ hourlyRate: 'x'.repeat(11 * 1024) }));
  assert.equal(res.status, 413);
});

test('GET /api/history validates limit', async () => {
  for (const bad of ['0', '101', 'abc', '1.5', '']) {
    const res = await fetch(`${base}/api/history?limit=${bad}`);
    assert.equal(res.status, 400, `limit=${bad}`);
  }
  const res = await fetch(`${base}/api/history?limit=1`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).length, 1);
});

test('history is newest first', async () => {
  const history = await (await fetch(`${base}/api/history`)).json();
  assert.equal(history[0].result.total, 9600); // POST above came after the API call
});

test('concurrent writes do not lose records', async () => {
  await fetch(`${base}/api/history`, { method: 'DELETE' });
  const url = `${base}/api/calculate?hourlyRate=1000&startTime=10:00&endTime=11:00&memberType=guest&projector=no`;
  await Promise.all(Array.from({ length: 20 }, () => fetch(url)));
  const history = await (await fetch(`${base}/api/history?limit=100`)).json();
  assert.equal(history.length, 20);
});

test('DELETE /api/history returns 204 with an empty body', async () => {
  const res = await fetch(`${base}/api/history`, { method: 'DELETE' });
  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
  assert.deepEqual(await (await fetch(`${base}/api/history`)).json(), []);
});

test('GET /api/history.csv returns a CSV attachment', async () => {
  await fetch(`${base}/api/calculate?hourlyRate=1500&startTime=19:00&endTime=21:00&memberType=resident&projector=no`);
  const res = await fetch(`${base}/api/history.csv`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  assert.equal(res.headers.get('content-disposition'), 'attachment; filename="history.csv"');
  const lines = (await res.text()).trim().split('\r\n');
  assert.equal(lines.length, 2);
  assert.match(lines[1], /,1800,off-peak$/);
});

test('GET /about shows the variant', async () => {
  const res = await fetch(`${base}/about`);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Coworking and Meeting Rooms/);
});

test('unknown paths return 404 (HTML or JSON for /api/)', async () => {
  const page = await fetch(`${base}/nope`);
  assert.equal(page.status, 404);
  assert.match(page.headers.get('content-type'), /text\/html/);
  const api = await fetch(`${base}/api/nope`);
  assert.equal(api.status, 404);
  assert.equal((await api.json()).error, 'NotFound');
});

test('wrong method on a known path returns 405 with Allow', async () => {
  const res = await fetch(`${base}/calculate`);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'POST');
  const api = await fetch(`${base}/api/history`, { method: 'PUT' });
  assert.equal(api.status, 405);
  assert.equal(api.headers.get('allow'), 'GET, DELETE');
});

test('corrupted history file returns a generic 500 without a stack trace', async () => {
  await writeFile(app.storage.file, '{ not json');
  const original = console.error;
  console.error = () => {}; // keep the test output clean
  try {
    const res = await fetch(`${base}/api/history`);
    assert.equal(res.status, 500);
    const body = await res.json();
    assert.deepEqual(body, { error: 'InternalServerError', message: 'Something went wrong' });
  } finally {
    console.error = original;
    await writeFile(app.storage.file, '[]');
  }
});
