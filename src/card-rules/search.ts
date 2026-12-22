import type { Card, CardType } from './types';

export type TypeFilter = 'all' | CardType;

/** A card with its lower-cased search keys, built once per list (memoise it). */
export type SearchEntry<C extends Card = Card> = { card: C; nickname: string; issuer: string };

export function normaliseQuery(query: string): string {
  return query.trim().toLowerCase();
}

export function buildSearchIndex<C extends Card>(cards: readonly C[]): SearchEntry<C>[] {
  return cards.map((card) => ({
    card,
    nickname: card.nickname.toLowerCase(),
    issuer: card.issuer.toLowerCase(),
  }));
}

/**
 * True when the query is empty or is a case-insensitive substring of the
 * nickname or issuer. Notes, loyalty numbers and other fields never match.
 */
export function matchesSearch(card: Pick<Card, 'nickname' | 'issuer'>, query: string): boolean {
  const q = normaliseQuery(query);
  return q === '' || card.nickname.toLowerCase().includes(q) || card.issuer.toLowerCase().includes(q);
}

/** Filters a prebuilt index by search text and type, keeping list order. */
export function filterCards<C extends Card>(
  index: readonly SearchEntry<C>[],
  query: string,
  typeFilter: TypeFilter = 'all',
): C[] {
  const q = normaliseQuery(query);
  const out: C[] = [];
  for (const entry of index) {
    if (typeFilter !== 'all' && entry.card.type !== typeFilter) continue;
    if (q !== '' && !entry.nickname.includes(q) && !entry.issuer.includes(q)) continue;
    out.push(entry.card);
  }
  return out;
}
