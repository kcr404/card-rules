import {
  COMMON_FIELDS,
  LOYALTY_FIELDS,
  PAYMENT_FIELDS,
  type Card,
  type CardDraft,
  type CardType,
  type DraftField,
} from './types';
import { formatExpiry } from './expiry';

/** The draft fields that apply to a card type, in form order. */
export function fieldsForType(type: CardType): readonly DraftField[] {
  return type === 'payment'
    ? [COMMON_FIELDS[0], COMMON_FIELDS[1], ...PAYMENT_FIELDS, COMMON_FIELDS[2], COMMON_FIELDS[3]]
    : [COMMON_FIELDS[0], COMMON_FIELDS[1], ...LOYALTY_FIELDS, COMMON_FIELDS[2], COMMON_FIELDS[3]];
}

/**
 * Returns a copy of the draft holding only the fields for its type, so hidden
 * fields are neither validated nor saved. Unknown keys are dropped too.
 */
export function stripForType(draft: CardDraft): CardDraft {
  const out: CardDraft = { type: draft.type };
  for (const field of fieldsForType(draft.type)) {
    if (draft[field] !== undefined) out[field] = draft[field];
  }
  return out;
}

/** Turns a stored card back into form values (used to pre-fill Edit). */
export function cardToDraft(card: Card): CardDraft {
  const common = {
    nickname: card.nickname,
    issuer: card.issuer,
    colour: card.colour,
    note: card.note ?? '',
  };
  if (card.type === 'payment') {
    return {
      type: 'payment',
      ...common,
      kind: card.kind,
      network: card.network,
      last4: card.last4,
      expiry: formatExpiry(card.expiryMonth, card.expiryYear),
      nameOnCard: card.nameOnCard ?? '',
    };
  }
  return { type: 'loyalty', ...common, loyaltyNumber: card.loyaltyNumber };
}
