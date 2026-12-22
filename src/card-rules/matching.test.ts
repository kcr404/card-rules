import { describe, expect, it } from 'vitest';
import {
  COLOUR_PRESETS,
  DEFAULT_COLOUR,
  buildSearchIndex,
  cardToDraft,
  fieldsForType,
  filterCards,
  findDuplicateCard,
  isDuplicate,
  matchesSearch,
  resolveColour,
  stripForType,
  validateCardDraft,
} from './index';
import { loyaltyCard, paymentCard } from './test-fixtures';

describe('findDuplicateCard @should (REQ-022)', () => {
  const existing = [paymentCard({ issuer: 'HDFC Bank', last4: '1234' }), loyaltyCard({ issuer: 'Fresh Mart' })];

  it('matches a payment card with the same issuer and last four', () => {
    expect(findDuplicateCard({ type: 'payment', issuer: 'HDFC Bank', last4: '1234' }, existing)).toBe(existing[0]);
  });

  it('ignores issuer case and surrounding whitespace', () => {
    expect(findDuplicateCard({ type: 'payment', issuer: '  hdfc BANK ', last4: '1234' }, existing)).toBe(existing[0]);
  });

  it('does not match different digits or issuer', () => {
    expect(findDuplicateCard({ type: 'payment', issuer: 'HDFC Bank', last4: '4321' }, existing)).toBeUndefined();
    expect(findDuplicateCard({ type: 'payment', issuer: 'HDFC', last4: '1234' }, existing)).toBeUndefined();
  });

  it('does not match the same issuer and digits on a different card type', () => {
    const cards = [loyaltyCard({ issuer: 'Acme', loyaltyNumber: '1234' })];
    expect(findDuplicateCard({ type: 'payment', issuer: 'Acme', last4: '1234' }, cards)).toBeUndefined();
    const payments = [paymentCard({ issuer: 'Acme', last4: '1234' })];
    expect(findDuplicateCard({ type: 'loyalty', issuer: 'Acme', loyaltyNumber: '1234' }, payments)).toBeUndefined();
  });

  it('matches loyalty numbers ignoring spaces, hyphens and case', () => {
    expect(isDuplicate({ type: 'loyalty', issuer: 'fresh mart', loyaltyNumber: 'abc 1234' }, existing[1]!)).toBe(true);
    expect(isDuplicate({ type: 'loyalty', issuer: 'Fresh Mart', loyaltyNumber: 'ABC-1235' }, existing[1]!)).toBe(false);
  });

  it('skips the card being edited', () => {
    const candidate = { type: 'payment' as const, issuer: 'HDFC Bank', last4: '1234' };
    expect(findDuplicateCard(candidate, existing, existing[0]!.id)).toBeUndefined();
  });
});

describe('search matching @must (REQ-017)', () => {
  const hdfc = paymentCard({ nickname: 'Travel', issuer: 'HDFC Bank', note: 'secret word' });
  const grocer = loyaltyCard({ nickname: 'Grocer', issuer: 'Fresh Mart', loyaltyNumber: 'ZZZ-9999' });
  const cards = [hdfc, grocer];
  const index = buildSearchIndex(cards);

  it.each<[string, string, unknown[]]>([
    ['"hdfc" finds issuer "HDFC Bank"', 'hdfc', [hdfc]],
    ['part of a nickname', 'roc', [grocer]],
    ['upper-case query', 'TRAV', [hdfc]],
    ['surrounding spaces are ignored', '  fresh ', [grocer]],
    ['note text does not match', 'secret', []],
    ['loyalty number does not match', 'zzz', []],
    ['empty query restores the full list', '', cards],
    ['whitespace-only query restores the full list', '   ', cards],
  ])('%s', (_label, query, expected) => {
    expect(filterCards(index, query)).toEqual(expected);
    expect(cards.filter((c) => matchesSearch(c, query))).toEqual(expected);
  });

  it('combines with the type filter', () => {
    expect(filterCards(index, '', 'payment')).toEqual([hdfc]);
    expect(filterCards(index, '', 'loyalty')).toEqual([grocer]);
    expect(filterCards(index, 'hdfc', 'loyalty')).toEqual([]);
  });

  it('filters 100 cards well within a keystroke budget', () => {
    const many = Array.from({ length: 100 }, (_, i) =>
      i % 2 ? paymentCard({ nickname: `Card ${i}`, issuer: `Bank ${i}` }) : loyaltyCard({ nickname: `Shop ${i}` }),
    );
    const bigIndex = buildSearchIndex(many);
    const start = performance.now();
    for (let i = 0; i < 100; i += 1) filterCards(bigIndex, `card ${i}`, 'all');
    const perKeystroke = (performance.now() - start) / 100;
    expect(perKeystroke).toBeLessThan(5);
  });
});

describe('colour presets @must (REQ-039)', () => {
  it('has 6 presets and the first is the default', () => {
    expect(COLOUR_PRESETS).toHaveLength(6);
    expect(DEFAULT_COLOUR).toBe(COLOUR_PRESETS[0].key);
  });

  it('falls back to the first preset for an unknown stored key', () => {
    expect(resolveColour('neon')).toBe(COLOUR_PRESETS[0]);
    expect(resolveColour(undefined)).toBe(COLOUR_PRESETS[0]);
    expect(resolveColour('red').key).toBe('red');
  });
});

describe('stripForType @must (REQ-019)', () => {
  it('payment forms show kind, network, last four, expiry and name on card, not loyalty number', () => {
    expect(fieldsForType('payment')).toEqual([
      'nickname',
      'issuer',
      'kind',
      'network',
      'last4',
      'expiry',
      'nameOnCard',
      'colour',
      'note',
    ]);
  });

  it('loyalty forms show the loyalty number and none of the payment fields', () => {
    expect(fieldsForType('loyalty')).toEqual(['nickname', 'issuer', 'loyaltyNumber', 'colour', 'note']);
  });

  it('drops other-type and unknown keys', () => {
    const stripped = stripForType({
      type: 'loyalty',
      nickname: 'A',
      loyaltyNumber: 'ABCD',
      last4: '1234',
      cvv: '123',
    } as never);
    expect(stripped).toEqual({ type: 'loyalty', nickname: 'A', loyaltyNumber: 'ABCD' });
  });

  it('never exposes a field for more than 4 card-number digits, CVV or PIN (REQ-043)', () => {
    const all = [...fieldsForType('payment'), ...fieldsForType('loyalty')].join(' ').toLowerCase();
    for (const banned of ['cvv', 'cvc', 'pin', 'pan', 'cardnumber']) expect(all).not.toContain(banned);
  });

  it('cardToDraft round-trips a stored card through validation', () => {
    const card = paymentCard({ expiryMonth: 3, expiryYear: 2029, last4: '0042', note: 'n' });
    const draft = cardToDraft(card);
    expect(draft.expiry).toBe('03/29');
    const result = validateCardDraft(draft);
    const { id: _id, createdAt: _c, updatedAt: _u, ...fields } = card;
    expect(result).toEqual({ ok: true, value: fields });
  });
});
