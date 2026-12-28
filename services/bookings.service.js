import { withTransaction } from '../db/pool.js';
import * as rooms from '../models/rooms.repository.js';
import * as bookings from '../models/bookings.repository.js';
import * as holidays from './holidays.service.js';
import { calculateBookingCost, MIN_BOOKING_MINUTES } from '../lib/calculator.js';
import { toAlmaty } from '../lib/almaty-time.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';

const MINUTE_MS = 60 * 1000;
const MAX_DAYS_AHEAD = 365;

const invalid = (field, message) => badRequest(message, { fields: { [field]: message } });

function checkPeriod(startsAt, endsAt) {
  if (startsAt % MINUTE_MS !== 0) throw invalid('startsAt', 'Start must be a whole minute');
  if (endsAt % MINUTE_MS !== 0) throw invalid('endsAt', 'End must be a whole minute');
  if (endsAt <= startsAt) throw invalid('endsAt', 'End must be later than the start');
  if (endsAt - startsAt < MIN_BOOKING_MINUTES * MINUTE_MS) throw invalid('endsAt', 'Minimum booking is 1 hour');
  if (startsAt <= Date.now()) throw invalid('startsAt', 'Start must be in the future');
  if (startsAt - Date.now() > MAX_DAYS_AHEAD * 24 * 60 * MINUTE_MS) {
    throw invalid('startsAt', `A room can be booked at most ${MAX_DAYS_AHEAD} days ahead`);
  }
  const start = toAlmaty(startsAt);
  const end = toAlmaty(endsAt);
  if (start.date !== end.date) throw invalid('endsAt', 'A booking must start and end on the same day (Almaty time)');
  return { date: start.date, startTime: start.time, endTime: end.time };
}

export function listByRoom(roomId) {
  return bookings.findByRoom(roomId);
}

export async function create(roomId, { userEmail, startsAt, endsAt, memberType, projector }) {
  const { date, startTime, endTime } = checkPeriod(startsAt, endsAt);

  const holiday = await holidays.findOn(date);
  if (holiday) throw conflict(`The space is closed on ${date}: ${holiday.name}`);

  return withTransaction(async (db) => {
    const room = await rooms.lockForBooking(roomId, db);
    if (!room) throw notFound('Room not found');
    if (!room.isActive) throw conflict('This room is not active and cannot be booked');
    if (await bookings.hasOverlap(roomId, startsAt, endsAt, db)) {
      throw conflict('The room is already booked for this time');
    }

    const { total } = calculateBookingCost({ hourlyRate: room.hourlyRate, startTime, endTime, memberType, projector });
    const booking = await bookings.insert(
      { roomId, userEmail, startsAt, endsAt, memberType, projector, totalPrice: total },
      db,
    );
    await rooms.incrementBookingsCount(roomId, db);
    return booking;
  });
}
