import { DEFAULT_COLOUR, isColourKey } from './colours';
import {
  NETWORKS,
  PAYMENT_KINDS,
  type CardDraft,
  type CardFields,
  type FieldErrors,
  type Network,
  type PaymentKind,
} from './types';
import { parseExpiry } from './expiry';
import { stripForType } from './strip';

/** Exact error messages from the field table. */
export const MESSAGES = {
  nickname: 'Enter a nickname of up to 30 characters',
  issuer: 'Enter the bank or store name',
  kind: 'Choose credit or debit',
  network: 'Choose a card network',
  last4: 'Enter only the last 4 digits',
  expiry: 'Enter expiry as MM/YY',
  nameOnCard: 'Use up to 40 characters',
  loyaltyNumber: 'Enter a valid loyalty number',
  note: 'Use up to 200 characters',
} as const;

/** Helper text shown under the note field. */
export const NOTE_HELPER_TEXT = "Don't store PINs or passwords here";

export const LIMITS = {
  nicknameMax: 30,
  issuerMax: 40,
  nameOnCardMax: 40,
  noteMax: 200,
  loyaltyNumberMin: 4,
  loyaltyNumberMax: 30,
} as const;

/** Display labels for the select options, in display order. */
export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = { credit: 'Credit', debit: 'Debit' };
export const NETWORK_LABELS: Record<Network, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  rupay: 'RuPay',
  amex: 'Amex',
  other: 'Other',
};

/** A validator returns the error message, or null when the value is valid. */
export type Validator = (value: unknown) => string | null;

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Length in Unicode code points, so an emoji counts as one character. */
function charLength(value: string): number {
  return Array.from(value).length;
}

export const validateNickname: Validator = (value) => {
  const v = text(value);
  return v.length > 0 && charLength(v) <= LIMITS.nicknameMax ? null : MESSAGES.nickname;
};

export const validateIssuer: Validator = (value) => {
  const v = text(value);
  return v.length > 0 && charLength(v) <= LIMITS.issuerMax ? null : MESSAGES.issuer;
};

export const validateKind: Validator = (value) =>
  (PAYMENT_KINDS as readonly unknown[]).includes(value) ? null : MESSAGES.kind;

export const validateNetwork: Validator = (value) =>
  (NETWORKS as readonly unknown[]).includes(value) ? null : MESSAGES.network;

const LAST4_RE = /^[0-9]{4}$/;

/** Exactly four ASCII digits. Longer input is rejected, never truncated. */
export const validateLast4: Validator = (value) => (LAST4_RE.test(text(value)) ? null : MESSAGES.last4);

/** MM/YY with month 01-12. Past dates are valid (the card is labelled Expired). */
export const validateExpiry: Validator = (value) => (parseExpiry(value) ? null : MESSAGES.expiry);

export const validateNameOnCard: Validator = (value) =>
  charLength(text(value)) <= LIMITS.nameOnCardMax ? null : MESSAGES.nameOnCard;

const LOYALTY_RE = /^[A-Za-z0-9 -]+$/;

/** 4-30 letters, digits, spaces or hyphens (after trimming surrounding spaces). */
export const validateLoyaltyNumber: Validator = (value) => {
  const v = text(value);
  return v.length >= LIMITS.loyaltyNumberMin && v.length <= LIMITS.loyaltyNumberMax && LOYALTY_RE.test(v)
    ? null
    : MESSAGES.loyaltyNumber;
};

export const validateNote: Validator = (value) =>
  charLength(text(value)) <= LIMITS.noteMax ? null : MESSAGES.note;

/** Colour always has a value (the first preset is pre-selected), so it never errors. */
export const validateColour: Validator = () => null;

/** Per-field validators, for blur validation in the form. */
export const FIELD_VALIDATORS = {
  nickname: validateNickname,
  issuer: validateIssuer,
  colour: validateColour,
  note: validateNote,
  kind: validateKind,
  network: validateNetwork,
  last4: validateLast4,
  expiry: validateExpiry,
  nameOnCard: validateNameOnCard,
  loyaltyNumber: validateLoyaltyNumber,
} as const satisfies Record<string, Validator>;

export type ValidationResult = { ok: true; value: CardFields } | { ok: false; errors: FieldErrors };

/**
 * Strips fields that don't apply to the draft's type, validates the rest and,
 * on success, returns trimmed, normalised card fields ready to store.
 * Errors are keyed by field in form (DOM) order.
 */
export function validateCardDraft(input: CardDraft): ValidationResult {
  const draft = stripForType(input);
  const errors: FieldErrors = {};
  const check = (field: keyof typeof FIELD_VALIDATORS) => {
    const message = FIELD_VALIDATORS[field](draft[field]);
    if (message) errors[field] = message;
  };

  check('nickname');
  check('issuer');
  if (draft.type === 'payment') {
    check('kind');
    check('network');
    check('last4');
    check('expiry');
    check('nameOnCard');
  } else {
    check('loyaltyNumber');
  }
  check('note');

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const common = {
    nickname: text(draft.nickname),
    issuer: text(draft.issuer),
    colour: isColourKey(draft.colour) ? draft.colour : DEFAULT_COLOUR,
    ...optional('note', text(draft.note)),
  };

  if (draft.type === 'payment') {
    const expiry = parseExpiry(draft.expiry)!;
    return {
      ok: true,
      value: {
        type: 'payment',
        ...common,
        kind: draft.kind as PaymentKind,
        network: draft.network as Network,
        last4: text(draft.last4),
        expiryMonth: expiry.expiryMonth,
        expiryYear: expiry.expiryYear,
        ...optional('nameOnCard', text(draft.nameOnCard)),
      },
    };
  }
  return { ok: true, value: { type: 'loyalty', ...common, loyaltyNumber: text(draft.loyaltyNumber) } };
}

function optional<K extends string>(key: K, value: string): Partial<Record<K, string>> {
  return value ? ({ [key]: value } as Record<K, string>) : {};
}
