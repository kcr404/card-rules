import type { Card, CardType } from './types';

/** What a duplicate check needs from the card being saved. */
export type DuplicateCandidate =
  | { type: 'payment'; issuer: string; last4: string }
  | { type: 'loyalty'; issuer: string; loyaltyNumber: string };

/** Issuers compare trimmed and case-folded. */
export function normaliseIssuer(issuer: string): string {
  return issuer.trim().toLowerCase();
}

/** Loyalty numbers compare with spaces and hyphens removed, case-folded. */
export function normaliseLoyaltyNumber(value: string): string {
  return value.replace(/[\s-]/g, '').toLowerCase();
}

function digitsOf(card: { type: CardType; last4?: string; loyaltyNumber?: string }): string {
  return card.type === 'payment' ? (card.last4 ?? '').trim() : normaliseLoyaltyNumber(card.loyaltyNumber ?? '');
}

/** True when both have the same type, normalised issuer and normalised digits. */
export function isDuplicate(candidate: DuplicateCandidate, card: Card): boolean {
  return (
    candidate.type === card.type &&
    normaliseIssuer(candidate.issuer) === normaliseIssuer(card.issuer) &&
    digitsOf(candidate) === digitsOf(card)
  );
}

/**
 * Returns the first existing card that duplicates the candidate, or undefined.
 * Pass `excludeId` when editing so a card never duplicates itself.
 */
export function findDuplicateCard(
  candidate: DuplicateCandidate,
  cards: readonly Card[],
  excludeId?: string,
): Card | undefined {
  return cards.find((card) => card.id !== excludeId && isDuplicate(candidate, card));
}
