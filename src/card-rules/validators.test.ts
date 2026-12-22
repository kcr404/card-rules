import { describe, expect, it } from 'vitest';
import {
  FIELD_VALIDATORS,
  MESSAGES,
  NETWORK_LABELS,
  NOTE_HELPER_TEXT,
  PAYMENT_KIND_LABELS,
  validateCardDraft,
  validateExpiry,
  validateIssuer,
  validateKind,
  validateLast4,
  validateLoyaltyNumber,
  validateNameOnCard,
  validateNetwork,
  validateNickname,
  validateNote,
  type CardDraft,
} from './index';

const s = (n: number, ch = 'a') => ch.repeat(n);

const validPayment: CardDraft = {
  type: 'payment',
  nickname: 'Travel',
  issuer: 'HDFC Bank',
  kind: 'credit',
  network: 'visa',
  last4: '1234',
  expiry: '08/28',
  nameOnCard: '',
  colour: 'slate',
  note: '',
};

const validLoyalty: CardDraft = {
  type: 'loyalty',
  nickname: 'Grocer',
  issuer: 'Fresh Mart',
  loyaltyNumber: 'ABC-1234',
  colour: 'slate',
  note: '',
};

type Row = [label: string, value: unknown, expected: string | null];

describe('field validators (table-driven) @must', () => {
  const tables: Record<string, [(v: unknown) => string | null, Row[]]> = {
    'nickname REQ-031': [
      validateNickname,
      [
        ['empty', '', MESSAGES.nickname],
        ['only spaces', '     ', MESSAGES.nickname],
        ['1 char', 'a', null],
        ['30 chars', s(30), null],
        ['31 chars', s(31), MESSAGES.nickname],
        ['30 chars with surrounding spaces', `  ${s(30)}  `, null],
        ['30 emoji count as 30', '😀'.repeat(30), null],
        ['non-string', undefined, MESSAGES.nickname],
      ],
    ],
    'issuer REQ-032': [
      validateIssuer,
      [
        ['empty', '', MESSAGES.issuer],
        ['spaces', '   ', MESSAGES.issuer],
        ['40 chars', s(40), null],
        ['41 chars after trimming', ` ${s(41)} `, MESSAGES.issuer],
        ['40 chars with surrounding spaces', `  ${s(40)}  `, null],
      ],
    ],
    'kind REQ-033': [
      validateKind,
      [
        ['none chosen', '', MESSAGES.kind],
        ['undefined', undefined, MESSAGES.kind],
        ['credit', 'credit', null],
        ['debit', 'debit', null],
        ['label case is not a key', 'Debit', MESSAGES.kind],
        ['other', 'prepaid', MESSAGES.kind],
      ],
    ],
    'network REQ-034': [
      validateNetwork,
      [
        ['none chosen', '', MESSAGES.network],
        ['visa', 'visa', null],
        ['mastercard', 'mastercard', null],
        ['rupay', 'rupay', null],
        ['amex', 'amex', null],
        ['other', 'other', null],
        ['discover', 'discover', MESSAGES.network],
      ],
    ],
    'last4 REQ-035 / REQ-043': [
      validateLast4,
      [
        ['4 digits', '1234', null],
        ['leading zeros', '0042', null],
        ['3 digits', '123', MESSAGES.last4],
        ['5 digits', '12345', MESSAGES.last4],
        ['letter', '12a4', MESSAGES.last4],
        ['16-digit PAN', '4111111111111111', MESSAGES.last4],
        ['16 digits with spaces', '4111 1111 1111 1111', MESSAGES.last4],
        ['empty', '', MESSAGES.last4],
        ['non-ASCII digits', '١٢٣٤', MESSAGES.last4],
        ['number type', 1234, MESSAGES.last4],
      ],
    ],
    'expiry REQ-036': [
      validateExpiry,
      [
        ['08/28', '08/28', null],
        ['12/26', '12/26', null],
        ['01/20 (past)', '01/20', null],
        ['13/27', '13/27', MESSAGES.expiry],
        ['00/27', '00/27', MESSAGES.expiry],
        ['single-digit month', '8/28', MESSAGES.expiry],
        ['four-digit year', '08/2028', MESSAGES.expiry],
        ['no slash', '0828', MESSAGES.expiry],
        ['empty', '', MESSAGES.expiry],
      ],
    ],
    'name on card REQ-037': [
      validateNameOnCard,
      [
        ['empty', '', null],
        ['undefined', undefined, null],
        ['40 chars', s(40), null],
        ['41 chars', s(41), MESSAGES.nameOnCard],
      ],
    ],
    'loyalty number REQ-038': [
      validateLoyaltyNumber,
      [
        ['ABC-1234', 'ABC-1234', null],
        ['AB-12 34', 'AB-12 34', null],
        ['4 chars', 'AB12', null],
        ['3 chars', 'AB1', MESSAGES.loyaltyNumber],
        ['30 chars', s(30, '1'), null],
        ['31 chars', s(31, '1'), MESSAGES.loyaltyNumber],
        ['hash', 'AB#1234', MESSAGES.loyaltyNumber],
        ['underscore', 'AB_1234', MESSAGES.loyaltyNumber],
        ['empty', '', MESSAGES.loyaltyNumber],
      ],
    ],
    'note REQ-040': [
      validateNote,
      [
        ['empty', '', null],
        ['200 chars', s(200), null],
        ['201 chars', s(201), MESSAGES.note],
      ],
    ],
  };

  for (const [name, [validator, rows]] of Object.entries(tables)) {
    describe(name, () => {
      it.each(rows)('%s', (_label, value, expected) => {
        expect(validator(value)).toBe(expected);
      });
    });
  }

  it('colour never errors because a value is always set (REQ-039)', () => {
    expect(FIELD_VALIDATORS.colour(undefined)).toBeNull();
  });

  it('exposes the note helper text (REQ-040)', () => {
    expect(NOTE_HELPER_TEXT).toBe("Don't store PINs or passwords here");
  });

  it('offers exactly Credit/Debit and the five networks', () => {
    expect(Object.values(PAYMENT_KIND_LABELS)).toEqual(['Credit', 'Debit']);
    expect(Object.values(NETWORK_LABELS)).toEqual(['Visa', 'Mastercard', 'RuPay', 'Amex', 'Other']);
  });

  it('has no validator for a full card number, CVV or PIN (REQ-043)', () => {
    const names = Object.keys(FIELD_VALIDATORS).join(' ').toLowerCase();
    for (const banned of ['cvv', 'cvc', 'pin', 'pan', 'cardnumber']) expect(names).not.toContain(banned);
  });
});

describe('validateCardDraft @must', () => {
  it('accepts the Travel payment card and normalises it (REQ-005, REQ-044)', () => {
    const result = validateCardDraft(validPayment);
    expect(result).toEqual({
      ok: true,
      value: {
        type: 'payment',
        nickname: 'Travel',
        issuer: 'HDFC Bank',
        colour: 'slate',
        kind: 'credit',
        network: 'visa',
        last4: '1234',
        expiryMonth: 8,
        expiryYear: 2028,
      },
    });
  });

  it('accepts the Grocer loyalty card with no payment fields', () => {
    const result = validateCardDraft(validLoyalty);
    expect(result).toEqual({
      ok: true,
      value: { type: 'loyalty', nickname: 'Grocer', issuer: 'Fresh Mart', colour: 'slate', loyaltyNumber: 'ABC-1234' },
    });
  });

  it('blocks a payment card with no kind with "Choose credit or debit"', () => {
    const result = validateCardDraft({ ...validPayment, kind: '' });
    expect(result).toEqual({ ok: false, errors: { kind: 'Choose credit or debit' } });
  });

  it('blocks a payment card with no network', () => {
    expect(validateCardDraft({ ...validPayment, network: '' })).toEqual({
      ok: false,
      errors: { network: 'Choose a card network' },
    });
  });

  it('stores Debit as "debit" and RuPay as "rupay"', () => {
    const result = validateCardDraft({ ...validPayment, kind: 'debit', network: 'rupay' });
    expect(result.ok && result.value.type === 'payment' && [result.value.kind, result.value.network]).toEqual([
      'debit',
      'rupay',
    ]);
  });

  it('keeps leading zeros in last4 as a string', () => {
    const result = validateCardDraft({ ...validPayment, last4: '0042' });
    expect(result.ok && result.value.type === 'payment' && result.value.last4).toBe('0042');
  });

  it('stores 12/26 as expiryMonth 12 and expiryYear 2026', () => {
    const result = validateCardDraft({ ...validPayment, expiry: '12/26' });
    expect(result.ok && result.value.type === 'payment' && [result.value.expiryMonth, result.value.expiryYear]).toEqual(
      [12, 2026],
    );
  });

  it('accepts a past expiry (01/20)', () => {
    const result = validateCardDraft({ ...validPayment, expiry: '01/20' });
    expect(result.ok).toBe(true);
  });

  it('saves a 30-character nickname with surrounding spaces trimmed', () => {
    const result = validateCardDraft({ ...validPayment, nickname: `  ${s(30)}  ` });
    expect(result.ok && result.value.nickname).toBe(s(30));
  });

  it('omits empty optional fields and trims filled ones', () => {
    const result = validateCardDraft({ ...validPayment, nameOnCard: '  A N Other ', note: ' gate code ' });
    expect(result.ok && result.value).toMatchObject({ nameOnCard: 'A N Other', note: 'gate code' });
    const empty = validateCardDraft(validPayment);
    expect(empty.ok && 'note' in empty.value).toBe(false);
    expect(empty.ok && 'nameOnCard' in empty.value).toBe(false);
  });

  it('falls back to the first preset for a missing or unknown colour', () => {
    const result = validateCardDraft({ ...validLoyalty, colour: 'neon' });
    expect(result.ok && result.value.colour).toBe('slate');
  });

  it('reports every failing field, in form order', () => {
    const result = validateCardDraft({ type: 'payment', note: s(201) });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors)).toEqual(['nickname', 'issuer', 'kind', 'network', 'last4', 'expiry', 'note']);
    }
  });

  it('does not validate or save hidden loyalty fields on a payment card (REQ-019)', () => {
    const result = validateCardDraft({ ...validPayment, loyaltyNumber: '#bad#' });
    expect(result.ok).toBe(true);
    expect(result.ok && 'loyaltyNumber' in result.value).toBe(false);
  });

  it('does not validate or save hidden payment fields on a loyalty card (REQ-019)', () => {
    const result = validateCardDraft({
      ...validLoyalty,
      kind: '',
      network: 'bogus',
      last4: '4111111111111111',
      expiry: '99/99',
      nameOnCard: s(41),
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      for (const key of ['kind', 'network', 'last4', 'expiryMonth', 'expiryYear', 'nameOnCard', 'expiry']) {
        expect(key in result.value).toBe(false);
      }
    }
  });
});
