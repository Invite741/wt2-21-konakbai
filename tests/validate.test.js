import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateBookingInput } from '../lib/validate.js';

const valid = { hourlyRate: '2000', startTime: '10:00', endTime: '12:00', memberType: 'member', projector: 'yes' };

test('valid input is converted to numbers and booleans', () => {
  const { ok, values, errors } = validateBookingInput(valid);
  assert.equal(ok, true);
  assert.deepEqual(errors, {});
  assert.deepEqual(values, { hourlyRate: 2000, startTime: '10:00', endTime: '12:00', memberType: 'member', projector: true });
});

test('empty form returns one error per field, all at once', () => {
  const { ok, errors } = validateBookingInput({});
  assert.equal(ok, false);
  assert.deepEqual(Object.keys(errors).sort(), ['endTime', 'hourlyRate', 'memberType', 'projector', 'startTime']);
});

test('empty hourly rate is "required", not 0', () => {
  const { errors } = validateBookingInput({ ...valid, hourlyRate: '' });
  assert.equal(errors.hourlyRate, 'Hourly rate is required');
});

test('hourly rate limits 100 and 100000 are inclusive', () => {
  assert.equal(validateBookingInput({ ...valid, hourlyRate: '100' }).ok, true);
  assert.equal(validateBookingInput({ ...valid, hourlyRate: '100000' }).ok, true);
  assert.match(validateBookingInput({ ...valid, hourlyRate: '99.99' }).errors.hourlyRate, /between 100 and 100000/);
  assert.match(validateBookingInput({ ...valid, hourlyRate: '100000.01' }).errors.hourlyRate, /between/);
  assert.match(validateBookingInput({ ...valid, hourlyRate: 'abc' }).errors.hourlyRate, /number/);
  assert.match(validateBookingInput({ ...valid, hourlyRate: '-5' }).errors.hourlyRate, /number/);
});

test('booking shorter than 1 hour or ending before start is rejected', () => {
  assert.equal(validateBookingInput({ ...valid, endTime: '10:59' }).errors.endTime, 'Minimum booking is 1 hour');
  assert.match(validateBookingInput({ ...valid, endTime: '09:00' }).errors.endTime, /later than start/);
  assert.equal(validateBookingInput({ ...valid, endTime: '11:00' }).ok, true);
});

test('enum fields reject unknown values', () => {
  const { errors } = validateBookingInput({ ...valid, memberType: 'vip', projector: 'maybe', startTime: '25:00' });
  assert.match(errors.memberType, /guest, member, resident/);
  assert.match(errors.projector, /yes/);
  assert.match(errors.startTime, /HH:MM/);
});
