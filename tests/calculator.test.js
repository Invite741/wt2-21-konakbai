import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { calculateBookingCost, timeToMinutes } from '../lib/calculator.js';

// All expected values below were calculated by hand:
//   subtotal = rate * hours + rate * peakHours * 0.2
//   total    = subtotal - subtotal * discount + (projector ? 1000 : 0)

describe('calculateBookingCost - typical inputs', () => {
  test('member, 10:00-12:00, projector: 2 peak hours', () => {
    // 2000*2 = 4000, surcharge 2000*2*0.2 = 800, subtotal 4800, -20% = 960, +1000 => 4840
    const r = calculateBookingCost({ hourlyRate: 2000, startTime: '10:00', endTime: '12:00', memberType: 'member', projector: true });
    assert.equal(r.hours, 2);
    assert.equal(r.peakHours, 2);
    assert.equal(r.offPeakHours, 0);
    assert.equal(r.baseCost, 4000);
    assert.equal(r.peakSurcharge, 800);
    assert.equal(r.subtotal, 4800);
    assert.equal(r.discountPercent, 20);
    assert.equal(r.memberDiscount, 960);
    assert.equal(r.equipmentFee, 1000);
    assert.equal(r.total, 4840);
    assert.equal(r.category, 'peak');
  });

  test('guest, 17:00-20:00, no projector: 1 peak hour + 2 off-peak hours', () => {
    // 3000*3 = 9000, surcharge 3000*1*0.2 = 600, subtotal 9600, no discount => 9600
    const r = calculateBookingCost({ hourlyRate: 3000, startTime: '17:00', endTime: '20:00', memberType: 'guest', projector: false });
    assert.equal(r.hours, 3);
    assert.equal(r.peakHours, 1);
    assert.equal(r.offPeakHours, 2);
    assert.equal(r.subtotal, 9600);
    assert.equal(r.memberDiscount, 0);
    assert.equal(r.total, 9600);
    assert.equal(r.category, 'mixed');
  });

  test('resident, 19:00-21:00 evening: off-peak, 40 % discount', () => {
    // 1500*2 = 3000, no surcharge, -40% = 1200 => 1800
    const r = calculateBookingCost({ hourlyRate: 1500, startTime: '19:00', endTime: '21:00', memberType: 'resident', projector: false });
    assert.equal(r.peakHours, 0);
    assert.equal(r.subtotal, 3000);
    assert.equal(r.memberDiscount, 1200);
    assert.equal(r.total, 1800);
    assert.equal(r.category, 'off-peak');
  });

  test('half hours are counted exactly: 08:30-10:30 guest', () => {
    // 2500*2 = 5000, peak 09:00-10:30 = 1.5 h, surcharge 2500*1.5*0.2 = 750 => 5750
    const r = calculateBookingCost({ hourlyRate: 2500, startTime: '08:30', endTime: '10:30', memberType: 'guest', projector: false });
    assert.equal(r.peakHours, 1.5);
    assert.equal(r.offPeakHours, 0.5);
    assert.equal(r.total, 5750);
    assert.equal(r.category, 'mixed');
  });
});

describe('calculateBookingCost - boundaries', () => {
  test('08:00-09:00 ends exactly when peak starts: no peak hours', () => {
    const r = calculateBookingCost({ hourlyRate: 1000, startTime: '08:00', endTime: '09:00', memberType: 'guest', projector: false });
    assert.equal(r.peakHours, 0);
    assert.equal(r.total, 1000);
    assert.equal(r.category, 'off-peak');
  });

  test('18:00-19:00 starts exactly when peak ends: no peak hours', () => {
    const r = calculateBookingCost({ hourlyRate: 1000, startTime: '18:00', endTime: '19:00', memberType: 'guest', projector: false });
    assert.equal(r.peakHours, 0);
    assert.equal(r.category, 'off-peak');
  });

  test('09:00-18:00 is the full peak window: all 9 hours are peak', () => {
    // 1000*9 = 9000, surcharge 1800, subtotal 10800, resident -40% = 4320 => 6480
    const r = calculateBookingCost({ hourlyRate: 1000, startTime: '09:00', endTime: '18:00', memberType: 'resident', projector: false });
    assert.equal(r.peakHours, 9);
    assert.equal(r.subtotal, 10800);
    assert.equal(r.total, 6480);
    assert.equal(r.category, 'peak');
  });

  test('exactly 1 hour is the minimum allowed booking', () => {
    const r = calculateBookingCost({ hourlyRate: 1200, startTime: '13:15', endTime: '14:15', memberType: 'member', projector: true });
    // 1200 + 240 = 1440, -20% = 288 => 1152 + 1000 = 2152
    assert.equal(r.hours, 1);
    assert.equal(r.total, 2152);
  });

  test('59 minutes is shorter than the minimum and is rejected', () => {
    assert.throws(
      () => calculateBookingCost({ hourlyRate: 1200, startTime: '13:15', endTime: '14:14', memberType: 'guest', projector: false }),
      RangeError,
    );
  });

  test('end before start is rejected (no overnight bookings)', () => {
    assert.throws(
      () => calculateBookingCost({ hourlyRate: 1200, startTime: '22:00', endTime: '01:00', memberType: 'guest', projector: false }),
      RangeError,
    );
  });
});

describe('calculateBookingCost - invalid arguments', () => {
  test('unknown member type throws', () => {
    assert.throws(() => calculateBookingCost({ hourlyRate: 1000, startTime: '10:00', endTime: '11:00', memberType: 'vip', projector: false }), RangeError);
  });

  test('timeToMinutes parses HH:MM and rejects 24:00', () => {
    assert.equal(timeToMinutes('00:00'), 0);
    assert.equal(timeToMinutes('23:59'), 1439);
    assert.throws(() => timeToMinutes('24:00'), TypeError);
    assert.throws(() => timeToMinutes('9:00'), TypeError);
  });
});
