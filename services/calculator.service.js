import { calculateBookingCost } from '../lib/calculator.js';
import { validateBookingInput, FIELDS } from '../lib/validate.js';
import { createStorage } from '../lib/storage.js';
import { badRequest } from '../lib/errors.js';

let history;
const getHistory = () => (history ??= createStorage(process.env.HISTORY_FILE));

export const isSubmitted = (raw = {}) => ['startTime', 'endTime', 'memberType', 'projector'].some((field) => raw[field] !== undefined);

export function pickInput(raw = {}) {
  return Object.fromEntries(FIELDS.filter((field) => raw[field] !== undefined).map((field) => [field, raw[field]]));
}

export async function calculate(raw, { save = false } = {}) {
  const input = pickInput(raw);
  const checked = validateBookingInput(input);
  if (!checked.ok) {
    throw badRequest('The booking data is invalid', { fields: checked.errors, values: input });
  }
  const result = calculateBookingCost(checked.values);
  if (save) await getHistory().add(checked.values, result);
  return { input: checked.values, result };
}

export function recent(limit = 5) {
  return getHistory().list({ limit });
}
