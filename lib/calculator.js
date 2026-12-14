// Variant 21 - Coworking and Meeting Rooms: booking cost calculator.
// Pure function: it gets plain numbers / strings / booleans and returns a new object.
// No file system, no request, no console - so it is easy to test and to reuse in A2.

export const PEAK_START_MINUTES = 9 * 60; // 09:00
export const PEAK_END_MINUTES = 18 * 60; // 18:00
export const PEAK_SURCHARGE_RATE = 0.2; // peak time is x1.2 = +20 %
export const MIN_BOOKING_MINUTES = 60; // minimum booking is 1 hour
export const PROJECTOR_FEE = 1000; // KZT, flat fee per booking

export const MEMBER_DISCOUNTS = Object.freeze({
  guest: 0,
  member: 0.2,
  resident: 0.4,
});

export const CATEGORIES = Object.freeze({
  'off-peak': 'Off-peak: no surcharge',
  mixed: 'Mixed: part of the booking is in peak time',
  peak: 'Peak: the whole booking is in peak time',
});

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** "HH:MM" -> minutes since midnight. Throws on anything else. */
export function timeToMinutes(value) {
  const match = TIME_PATTERN.exec(value);
  if (!match) throw new TypeError(`Invalid time "${value}", expected HH:MM between 00:00 and 23:59`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Rounds a value for display (2 decimals). Only used on final values. */
export function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates the cost of one meeting-room booking on one day.
 *
 * @param {object} input
 * @param {number} input.hourlyRate   price of one hour in KZT (> 0)
 * @param {string} input.startTime    "HH:MM"
 * @param {string} input.endTime      "HH:MM", at least 1 hour after startTime, same day
 * @param {'guest'|'member'|'resident'} input.memberType
 * @param {boolean} input.projector   projector needed (+1 000 KZT)
 */
export function calculateBookingCost({ hourlyRate, startTime, endTime, memberType, projector }) {
  if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) {
    throw new RangeError('hourlyRate must be a positive number');
  }
  if (!Object.hasOwn(MEMBER_DISCOUNTS, memberType)) {
    throw new RangeError(`Unknown member type "${memberType}"`);
  }

  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const totalMinutes = end - start;
  if (totalMinutes < MIN_BOOKING_MINUTES) {
    throw new RangeError('Minimum booking is 1 hour and the end time must be after the start time');
  }

  // Overlap of [start, end) with the peak window [09:00, 18:00).
  const peakMinutes = Math.max(0, Math.min(end, PEAK_END_MINUTES) - Math.max(start, PEAK_START_MINUTES));
  const offPeakMinutes = totalMinutes - peakMinutes;

  const hours = totalMinutes / 60;
  const peakHours = peakMinutes / 60;
  const offPeakHours = offPeakMinutes / 60;

  const baseCost = hourlyRate * hours;
  const peakSurcharge = hourlyRate * peakHours * PEAK_SURCHARGE_RATE;
  const subtotal = baseCost + peakSurcharge;

  const discountRate = MEMBER_DISCOUNTS[memberType];
  const memberDiscount = subtotal * discountRate;
  const equipmentFee = projector ? PROJECTOR_FEE : 0;
  const total = subtotal - memberDiscount + equipmentFee;

  let category = 'mixed';
  if (peakMinutes === 0) category = 'off-peak';
  else if (peakMinutes === totalMinutes) category = 'peak';

  return {
    hours: round2(hours),
    peakHours: round2(peakHours),
    offPeakHours: round2(offPeakHours),
    baseCost: round2(baseCost),
    peakSurcharge: round2(peakSurcharge),
    subtotal: round2(subtotal),
    discountPercent: discountRate * 100,
    memberDiscount: round2(memberDiscount),
    equipmentFee,
    total: round2(total),
    currency: 'KZT',
    category,
    categoryLabel: CATEGORIES[category],
  };
}
