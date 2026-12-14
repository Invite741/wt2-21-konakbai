import { MEMBER_DISCOUNTS, MIN_BOOKING_MINUTES, timeToMinutes } from './calculator.js';

export const LIMITS = Object.freeze({
  hourlyRate: { min: 100, max: 100000 },
});

export const FIELDS = Object.freeze(['hourlyRate', 'startTime', 'endTime', 'memberType', 'projector']);
export const MEMBER_TYPES = Object.freeze(Object.keys(MEMBER_DISCOUNTS));
export const PROJECTOR_OPTIONS = Object.freeze(['yes', 'no']);

const NUMBER_PATTERN = /^\d+(\.\d{1,2})?$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function text(raw, field) {
  const value = raw?.[field];
  return typeof value === 'string' ? value.trim() : '';
}

export function validateBookingInput(raw = {}) {
  const errors = {};
  const values = {};

  const rate = text(raw, 'hourlyRate');
  const { min, max } = LIMITS.hourlyRate;
  if (rate === '') {
    errors.hourlyRate = 'Hourly rate is required';
  } else if (!NUMBER_PATTERN.test(rate)) {
    errors.hourlyRate = 'Hourly rate must be a positive number with at most 2 decimals';
  } else {
    const number = Number(rate);
    if (number < min || number > max) {
      errors.hourlyRate = `Hourly rate must be between ${min} and ${max} KZT`;
    } else {
      values.hourlyRate = number;
    }
  }

  for (const [field, label] of [['startTime', 'Start time'], ['endTime', 'End time']]) {
    const value = text(raw, field);
    if (value === '') errors[field] = `${label} is required`;
    else if (!TIME_PATTERN.test(value)) errors[field] = `${label} must be in HH:MM format between 00:00 and 23:59`;
    else values[field] = value;
  }

  if (values.startTime && values.endTime) {
    const minutes = timeToMinutes(values.endTime) - timeToMinutes(values.startTime);
    if (minutes <= 0) {
      errors.endTime = 'End time must be later than start time (bookings end on the same day)';
    } else if (minutes < MIN_BOOKING_MINUTES) {
      errors.endTime = 'Minimum booking is 1 hour';
    }
  }

  const memberType = text(raw, 'memberType');
  if (memberType === '') errors.memberType = 'Member type is required';
  else if (!MEMBER_TYPES.includes(memberType)) errors.memberType = `Member type must be one of: ${MEMBER_TYPES.join(', ')}`;
  else values.memberType = memberType;

  const projector = text(raw, 'projector');
  if (projector === '') errors.projector = 'Choose whether you need a projector';
  else if (!PROJECTOR_OPTIONS.includes(projector)) errors.projector = 'Projector must be "yes" or "no"';
  else values.projector = projector === 'yes';

  const ok = Object.keys(errors).length === 0;
  if (!ok) {
    for (const field of Object.keys(errors)) delete values[field];
  }
  return { ok, values, errors };
}
