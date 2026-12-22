import type { LoyaltyCard, PaymentCard } from './types';

let counter = 0;

function uuid(): string {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`;
}

const NOW = '2026-12-22T10:00:00.000Z';

export function paymentCard(overrides: Partial<PaymentCard> = {}): PaymentCard {
  return {
    id: uuid(),
    type: 'payment',
    nickname: 'Travel',
    issuer: 'HDFC Bank',
    colour: 'slate',
    kind: 'credit',
    network: 'visa',
    last4: '1234',
    expiryMonth: 8,
    expiryYear: 2028,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

export function loyaltyCard(overrides: Partial<LoyaltyCard> = {}): LoyaltyCard {
  return {
    id: uuid(),
    type: 'loyalty',
    nickname: 'Grocer',
    issuer: 'Fresh Mart',
    colour: 'green',
    loyaltyNumber: 'ABC-1234',
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}
