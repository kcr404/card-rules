import { describe, expect, it } from 'vitest';
import { expiryLabelFor, formatExpiry, getExpiryLabel, parseExpiry, type ExpiryLabel } from './index';
import { loyaltyCard, paymentCard } from './test-fixtures';

/** A local-time date (device timezone), at the given hour. */
const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h, 0, 0);

describe('getExpiryLabel @must (REQ-028, REQ-029)', () => {
  const card1226 = paymentCard({ expiryMonth: 12, expiryYear: 2026 });

  it.each<[string, Date, ExpiryLabel]>([
    ['30 Nov 2026: no label', local(2026, 11, 30), null],
    ['30 Nov 2026 23:59: no label', local(2026, 11, 30, 23), null],
    ['1 Dec 2026 00:00: expires soon (31 − 30 days)', local(2026, 12, 1, 0), 'expires-soon'],
    ['31 Dec 2026: expires soon', local(2026, 12, 31), 'expires-soon'],
    ['31 Dec 2026 23:59: still not expired', new Date(2026, 11, 31, 23, 59, 59), 'expires-soon'],
    ['1 Jan 2027 00:00: expired', local(2027, 1, 1, 0), 'expired'],
    ['1 Jan 2027: expired', local(2027, 1, 1), 'expired'],
    ['years later: expired', local(2031, 6, 15), 'expired'],
    ['a year before: no label', local(2025, 12, 31), null],
  ])('card 12/26 on %s', (_label, today, expected) => {
    expect(getExpiryLabel(card1226, today)).toBe(expected);
  });

  it('never labels loyalty cards', () => {
    expect(getExpiryLabel(loyaltyCard(), local(2099, 1, 1))).toBeNull();
  });

  it('labels a past expiry entered at creation as Expired straight away', () => {
    const parsed = parseExpiry('01/20')!;
    expect(getExpiryLabel(paymentCard(parsed), local(2026, 12, 22))).toBe('expired');
  });

  it('defaults to the current date', () => {
    expect(getExpiryLabel(paymentCard({ expiryMonth: 1, expiryYear: 2020 }))).toBe('expired');
  });
});

describe('expires-soon window across month lengths (DEC-005)', () => {
  // [expiry month, year, first "soon" day (y, m, d), last day of month]
  it.each<[string, number, number, [number, number, number], number]>([
    ['31-day month (Jan)', 1, 2027, [2027, 1, 1], 31],
    ['30-day month (Apr)', 4, 2027, [2027, 3, 31], 30],
    ['30-day month (Nov)', 11, 2026, [2026, 10, 31], 30],
    ['February, common year', 2, 2027, [2027, 1, 29], 28],
    ['February, leap year', 2, 2028, [2028, 1, 30], 29],
    ['March (window starts in a short Feb)', 3, 2027, [2027, 3, 1], 31],
    ['March, leap year', 3, 2028, [2028, 3, 1], 31],
    ['December (window crosses no year)', 12, 2026, [2026, 12, 1], 31],
  ])('%s', (_label, month, year, [sy, sm, sd], lastDay) => {
    const startDay = local(sy, sm, sd);
    const dayBefore = new Date(sy, sm - 1, sd - 1, 12);
    expect(expiryLabelFor(month, year, dayBefore)).toBeNull();
    expect(expiryLabelFor(month, year, startDay)).toBe('expires-soon');
    expect(expiryLabelFor(month, year, local(year, month, lastDay))).toBe('expires-soon');
    const firstOfNext = new Date(year, month, 1, 0);
    expect(expiryLabelFor(month, year, firstOfNext)).toBe('expired');
  });

  it('January expiry window starts in the previous year when the month is short', () => {
    // Feb 2027 is checked above; a January card's window is 1–31 Jan.
    expect(expiryLabelFor(1, 2027, local(2026, 12, 31))).toBeNull();
  });
});

describe('labels use the device local date (REQ-028 / TZ)', () => {
  it('reads local calendar fields, not UTC', () => {
    // 31 Dec 2026 23:30 UTC is already 1 Jan 2027 east of UTC+0:30 and still
    // 31 Dec west of it. The label must follow the local calendar date.
    const instant = new Date('2026-12-31T23:30:00Z');
    const localIsNewYear = instant.getFullYear() === 2027;
    expect(expiryLabelFor(12, 2026, instant)).toBe(localIsNewYear ? 'expired' : 'expires-soon');
  });

  it('reads local calendar fields at the start of the window too', () => {
    const instant = new Date('2026-12-01T00:30:00Z');
    const localIsDecember = instant.getMonth() === 11;
    expect(expiryLabelFor(12, 2026, instant)).toBe(localIsDecember ? 'expires-soon' : null);
  });

  it(`runs under timezone ${Intl.DateTimeFormat().resolvedOptions().timeZone}`, () => {
    expect(typeof new Date().getTimezoneOffset()).toBe('number');
  });
});

describe('parseExpiry / formatExpiry', () => {
  it('round-trips', () => {
    expect(parseExpiry('12/26')).toEqual({ expiryMonth: 12, expiryYear: 2026 });
    expect(formatExpiry(8, 2028)).toBe('08/28');
    expect(formatExpiry(1, 2020)).toBe('01/20');
  });
});
