import { describe, expect, it } from 'vitest';
import { emptyWallet, isCard, isWalletStore, parseWalletStore, validateCardDraft } from './index';
import { loyaltyCard, paymentCard } from './test-fixtures';

const json = (v: unknown) => JSON.stringify(v);

describe('parseWalletStore @must (REQ-044, REQ-045, REQ-052)', () => {
  it('treats a missing value as an empty version-1 wallet', () => {
    expect(parseWalletStore(null)).toEqual({ ok: true, store: { version: 1, cards: [] } });
    expect(emptyWallet().version).toBe(1);
  });

  it('accepts a wallet with a payment and a loyalty card, round-tripped through JSON', () => {
    const store = { version: 1, cards: [paymentCard({ last4: '0042' }), loyaltyCard()] };
    const result = parseWalletStore(json(store));
    expect(result).toEqual({ ok: true, store });
    expect(result.ok && result.store.cards.length).toBe(2);
  });

  it('keeps last4 as a string', () => {
    const result = parseWalletStore(json({ version: 1, cards: [paymentCard({ last4: '0042' })] }));
    const card = result.ok ? result.store.cards[0] : undefined;
    expect(card?.type === 'payment' && card.last4).toBe('0042');
  });

  it('rejects a card of type "gift" as unknown-card-type', () => {
    const gift = { ...loyaltyCard(), type: 'gift' };
    expect(parseWalletStore(json({ version: 1, cards: [paymentCard(), gift] }))).toEqual({
      ok: false,
      reason: 'unknown-card-type',
    });
  });

  it.each([
    ['not JSON', '{nope', 'invalid-json'],
    ['empty string', '', 'invalid-json'],
    ['version 2', json({ version: 2, cards: [] }), 'unsupported-version'],
    ['version "1"', json({ version: '1', cards: [] }), 'unsupported-version'],
    ['no version', json({ cards: [] }), 'unsupported-version'],
    ['array root', json([]), 'invalid-schema'],
    ['null root', 'null', 'invalid-schema'],
    ['cards not array', json({ version: 1, cards: {} }), 'invalid-schema'],
    ['card is a string', json({ version: 1, cards: ['x'] }), 'invalid-schema'],
  ])('rejects %s', (_label, raw, reason) => {
    expect(parseWalletStore(raw)).toEqual({ ok: false, reason });
  });

  it.each<[string, Record<string, unknown>]>([
    ['numeric last4', { last4: 42 }],
    ['5-digit last4', { last4: '12345' }],
    ['16-digit last4', { last4: '4111111111111111' }],
    ['month 0', { expiryMonth: 0 }],
    ['month 13', { expiryMonth: 13 }],
    ['two-digit year', { expiryYear: 26 }],
    ['string month', { expiryMonth: '12' }],
    ['unknown kind', { kind: 'prepaid' }],
    ['unknown network', { network: 'discover' }],
    ['non-UUID id', { id: 'does-not-exist' }],
    ['non-ISO createdAt', { createdAt: 'yesterday' }],
    ['missing nickname', { nickname: undefined }],
    ['numeric note', { note: 5 }],
    ['payment with loyaltyNumber', { loyaltyNumber: 'ABC-1234' }],
  ])('rejects a payment card with %s', (_label, patch) => {
    const card = { ...paymentCard(), ...patch };
    expect(isCard(JSON.parse(json(card)))).toBe(false);
    expect(parseWalletStore(json({ version: 1, cards: [card] }))).toEqual({ ok: false, reason: 'invalid-schema' });
  });

  it('rejects a loyalty card carrying payment keys', () => {
    const card = { ...loyaltyCard(), last4: '1234' };
    expect(isCard(card)).toBe(false);
  });

  it('accepts an unknown colour key (it falls back on display)', () => {
    expect(isCard(paymentCard({ colour: 'neon' }))).toBe(true);
  });

  it('accepts cards built from validated drafts', () => {
    const fields = validateCardDraft({
      type: 'loyalty',
      nickname: 'Grocer',
      issuer: 'Fresh Mart',
      loyaltyNumber: 'ABC-1234',
    });
    if (!fields.ok) throw new Error('expected valid');
    const card = {
      ...fields.value,
      id: '3f2c1d4e-5b6a-4c7d-8e9f-0a1b2c3d4e5f',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    expect(isWalletStore({ version: 1, cards: [card] })).toBe(true);
    expect(Object.keys(card)).not.toContain('last4');
  });
});
