import { NETWORKS, PAYMENT_KINDS, type Card, type WalletStore } from './types';

/**
 * Hand-written guard for the stored wallet document. Keep it in step with the
 * types in ./types.ts by hand (no schema library, to save bundle size).
 */

export const WALLET_VERSION = 1;

export function emptyWallet(): WalletStore {
  return { version: 1, cards: [] };
}

export type WalletParseError = 'invalid-json' | 'unsupported-version' | 'unknown-card-type' | 'invalid-schema';

export type WalletParseResult = { ok: true; store: WalletStore } | { ok: false; reason: WalletParseError };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LAST4_RE = /^[0-9]{4}$/;
// ISO 8601 date-time, e.g. 2026-12-22T10:15:00.000Z or with an offset.
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

const PAYMENT_KEYS = ['kind', 'network', 'last4', 'expiryMonth', 'expiryYear', 'nameOnCard'] as const;

type Obj = Record<string, unknown>;

function isObject(value: unknown): value is Obj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}

function isTimestamp(value: unknown): boolean {
  return typeof value === 'string' && ISO_RE.test(value) && !Number.isNaN(Date.parse(value));
}

function isBaseCard(c: Obj): boolean {
  return (
    typeof c.id === 'string' &&
    UUID_RE.test(c.id) &&
    isNonEmptyString(c.nickname) &&
    isNonEmptyString(c.issuer) &&
    typeof c.colour === 'string' &&
    isOptionalString(c.note) &&
    isTimestamp(c.createdAt) &&
    isTimestamp(c.updatedAt)
  );
}

function isPaymentCard(c: Obj): boolean {
  return (
    (PAYMENT_KINDS as readonly unknown[]).includes(c.kind) &&
    (NETWORKS as readonly unknown[]).includes(c.network) &&
    typeof c.last4 === 'string' &&
    LAST4_RE.test(c.last4) &&
    Number.isInteger(c.expiryMonth) &&
    (c.expiryMonth as number) >= 1 &&
    (c.expiryMonth as number) <= 12 &&
    Number.isInteger(c.expiryYear) &&
    (c.expiryYear as number) >= 1000 &&
    (c.expiryYear as number) <= 9999 &&
    isOptionalString(c.nameOnCard) &&
    !('loyaltyNumber' in c)
  );
}

function isLoyaltyCard(c: Obj): boolean {
  return isNonEmptyString(c.loyaltyNumber) && PAYMENT_KEYS.every((k) => !(k in c));
}

/** Type guard for a single stored card (structure, not form-level lengths). */
export function isCard(value: unknown): value is Card {
  if (!isObject(value) || !isBaseCard(value)) return false;
  if (value.type === 'payment') return isPaymentCard(value);
  if (value.type === 'loyalty') return isLoyaltyCard(value);
  return false;
}

/** Validates an already-parsed value as a version-1 WalletStore. */
export function checkWalletStore(value: unknown): WalletParseResult {
  if (!isObject(value)) return { ok: false, reason: 'invalid-schema' };
  if (value.version !== WALLET_VERSION) return { ok: false, reason: 'unsupported-version' };
  if (!Array.isArray(value.cards)) return { ok: false, reason: 'invalid-schema' };
  for (const card of value.cards) {
    if (isObject(card) && card.type !== 'payment' && card.type !== 'loyalty') {
      return { ok: false, reason: 'unknown-card-type' };
    }
    if (!isCard(card)) return { ok: false, reason: 'invalid-schema' };
  }
  return { ok: true, store: value as WalletStore };
}

export function isWalletStore(value: unknown): value is WalletStore {
  return checkWalletStore(value).ok;
}

/**
 * Parses the raw stored string. A missing value (null) is an empty wallet.
 * Any failure means the whole wallet is unreadable; callers must not write
 * over it until the user resets.
 */
export function parseWalletStore(raw: string | null): WalletParseResult {
  if (raw === null) return { ok: true, store: emptyWallet() };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  return checkWalletStore(value);
}
