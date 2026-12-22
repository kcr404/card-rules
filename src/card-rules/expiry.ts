import type { Card } from './types';

export type ExpiryLabel = 'expired' | 'expires-soon' | null;

export const EXPIRY_LABEL_TEXT = {
  expired: 'Expired',
  'expires-soon': 'Expires soon',
} as const;

/** Days before the last day of the expiry month when "Expires soon" starts. */
export const EXPIRES_SOON_DAYS = 30;

const EXPIRY_RE = /^([0-9]{2})\/([0-9]{2})$/;

/** Parses "MM/YY" into month 1-12 and a four-digit year (20YY), or null. */
export function parseExpiry(value: unknown): { expiryMonth: number; expiryYear: number } | null {
  const match = EXPIRY_RE.exec(typeof value === 'string' ? value.trim() : '');
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  return { expiryMonth: month, expiryYear: 2000 + Number(match[2]) };
}

/** Formats a stored month/year back to "MM/YY". */
export function formatExpiry(expiryMonth: number, expiryYear: number): string {
  return `${String(expiryMonth).padStart(2, '0')}/${String(expiryYear % 100).padStart(2, '0')}`;
}

/** A calendar date as a sortable integer yyyymmdd (no time, no timezone). */
function dayKey(year: number, month: number, day: number): number {
  return year * 10000 + month * 100 + day;
}

/**
 * Label for a payment card's expiry, computed from `today`'s *local* calendar
 * date (the device timezone):
 * - "expired" from the 1st of the month after the expiry month;
 * - "expires-soon" from (last day of the expiry month − 30 days) until then;
 * - otherwise null. Loyalty cards always get null.
 */
export function getExpiryLabel(card: Card, today: Date = new Date()): ExpiryLabel {
  if (card.type !== 'payment') return null;
  return expiryLabelFor(card.expiryMonth, card.expiryYear, today);
}

export function expiryLabelFor(expiryMonth: number, expiryYear: number, today: Date = new Date()): ExpiryLabel {
  const todayKey = dayKey(today.getFullYear(), today.getMonth() + 1, today.getDate());

  // Day 0 of the next month is the last day of the expiry month.
  const lastDay = new Date(expiryYear, expiryMonth, 0).getDate();
  const expiredFrom = expiryMonth === 12 ? dayKey(expiryYear + 1, 1, 1) : dayKey(expiryYear, expiryMonth + 1, 1);
  if (todayKey >= expiredFrom) return 'expired';

  // Date normalises a day <= 0 into the previous month(s), handling month lengths.
  const soon = new Date(expiryYear, expiryMonth - 1, lastDay - EXPIRES_SOON_DAYS);
  if (todayKey >= dayKey(soon.getFullYear(), soon.getMonth() + 1, soon.getDate())) return 'expires-soon';

  return null;
}
