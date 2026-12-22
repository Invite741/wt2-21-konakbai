import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { checkSchema, validate } from '../middlewares/validate.js';

describe('validate(schema)', () => {
  test('converts strings to numbers and trims text', () => {
    const { values, errors } = checkSchema(
      { title: { type: 'string', required: true }, count: { type: 'integer' }, price: { type: 'number' } },
      { title: '  Hall ', count: '7', price: '10.5' },
    );
    assert.deepEqual(errors, {});
    assert.deepEqual(values, { title: 'Hall', count: 7, price: 10.5 });
  });

  test('collects all errors, not only the first one', () => {
    const { errors } = checkSchema(
      { title: { type: 'string', required: true }, count: { type: 'integer', min: 1 }, kind: { type: 'enum', values: ['a', 'b'] } },
      { title: '   ', count: '0', kind: 'c' },
    );
    assert.deepEqual(Object.keys(errors), ['title', 'count', 'kind']);
  });

  test('min and max are inclusive', () => {
    const schema = { n: { type: 'integer', min: 1, max: 50 } };
    for (const n of ['1', '50']) assert.deepEqual(checkSchema(schema, { n }).errors, {});
    for (const n of ['0', '51', '1.5', 'abc']) assert.ok(checkSchema(schema, { n }).errors.n, n);
  });

  test('rejects impossible dates', () => {
    const schema = { d: { type: 'date', min: '2026-01-01' } };
    assert.deepEqual(checkSchema(schema, { d: '2026-02-28' }).errors, {});
    for (const d of ['2026-02-31', '2026-13-01', '01.02.2026', '2025-12-31']) assert.ok(checkSchema(schema, { d }).errors.d, d);
  });

  test('middleware calls next(err) with status 400 and field messages', () => {
    let received;
    validate({ title: { type: 'string', required: true } })({ body: {} }, {}, (err) => { received = err; });
    assert.equal(received.status, 400);
    assert.deepEqual(received.fields, { title: 'title is required' });
  });
});
