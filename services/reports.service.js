import * as repository from '../models/reports.repository.js';
import { badRequest } from '../lib/errors.js';

export async function roomUsage({ from, to } = {}) {
  if (from && to && from > to) {
    const message = 'To must not be before From';
    throw badRequest(message, { fields: { to: message } });
  }
  return repository.roomUsage({ from, to });
}
