import { badRequest, conflict } from './errors.js';

const UNIQUE_MESSAGES = {
  rooms_name_unique: { field: 'name', message: 'A room with this name already exists' },
};

const CHECK_MESSAGES = {
  rooms_phone_booth_check: 'A phone booth holds at most 4 people',
  bookings_period_check: 'A booking must last at least 1 hour',
};

export function fromDatabaseError(err, { isDelete = false } = {}) {
  switch (err.code) {
    case '23505': {
      const known = UNIQUE_MESSAGES[err.constraint];
      if (!known) return conflict('This record already exists', { cause: err });
      return conflict(known.message, { cause: err, fields: { [known.field]: known.message } });
    }
    case '23001':
    case '23503':
      return isDelete
        ? conflict('This record is used by other records and cannot be deleted', { cause: err })
        : badRequest('The request refers to a record that does not exist', { cause: err });
    case '23502':
      return badRequest('A required value is missing or unknown', { cause: err });
    case '23514':
      return badRequest(CHECK_MESSAGES[err.constraint] ?? 'A value breaks a rule of the database', { cause: err });
    case '22P02':
    case '22021':
      return badRequest('The id or another value has an invalid format', { cause: err });
    default:
      return err;
  }
}
