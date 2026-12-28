import { MEMBER_DISCOUNTS } from '../lib/calculator.js';

export const bookingSchema = {
  userEmail: { type: 'email', label: 'Email', required: true },
  startsAt: { type: 'datetime', label: 'Start', required: true },
  endsAt: { type: 'datetime', label: 'End', required: true },
  memberType: { type: 'enum', label: 'Member type', values: Object.keys(MEMBER_DISCOUNTS), default: 'guest' },
  projector: { type: 'boolean', label: 'Projector', strict: true, default: false },
};

export const reportQuerySchema = {
  from: { type: 'date', label: 'From' },
  to: { type: 'date', label: 'To' },
};

export const roomQuerySchema = {
  include: { type: 'enum', label: 'Include', values: ['external'] },
};

export const holidaysQuerySchema = {
  country: { type: 'string', label: 'Country', min: 2, max: 2, default: 'KZ' },
  year: { type: 'integer', label: 'Year', min: 2000, max: 2075 },
};
