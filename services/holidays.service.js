import * as nager from './nager.client.js';
import { badRequest } from '../lib/errors.js';
import { toAlmaty } from '../lib/almaty-time.js';

const HOME_COUNTRY = 'KZ';
const DAY_MS = 24 * 60 * 60 * 1000;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;

const today = () => toAlmaty(new Date()).date;
const toUtc = (date) => new Date(`${date}T00:00:00Z`);

const describe = (holiday) => ({
  date: holiday.date,
  name: holiday.name,
  localName: holiday.localName,
  weekday: toUtc(holiday.date).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }),
  daysLeft: Math.round((toUtc(holiday.date) - toUtc(today())) / DAY_MS),
});

export async function list({ year = Number(today().slice(0, 4)), country = HOME_COUNTRY } = {}) {
  const code = country.toUpperCase();
  if (!COUNTRY_PATTERN.test(code)) {
    const message = 'Country must be a two-letter code, for example KZ';
    throw badRequest(message, { fields: { country: message } });
  }
  const { holidays, source } = await nager.getPublicHolidays(year, code);
  return { items: holidays.map(describe), country: code, year, source };
}

export async function findOn(date) {
  const { holidays } = await nager.getPublicHolidays(Number(date.slice(0, 4)), HOME_COUNTRY);
  return holidays.find((holiday) => holiday.date === date) ?? null;
}

export async function upcoming(limit = 3) {
  const year = Number(today().slice(0, 4));
  const [current, next] = await Promise.all([list({ year }), list({ year: year + 1 })]);
  const closedDays = [...current.items, ...next.items].filter((holiday) => holiday.daysLeft >= 0).slice(0, limit);
  return { closedToday: closedDays.some((holiday) => holiday.daysLeft === 0), nextClosedDays: closedDays };
}
