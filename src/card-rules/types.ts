/**
 * Card data model (version 1 of the stored wallet document).
 *
 * A Card is a discriminated union on `type`. A loyalty card's JSON has no
 * payment keys at all, and a payment card has no `loyaltyNumber`.
 */

export const CARD_TYPES = ['payment', 'loyalty'] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const PAYMENT_KINDS = ['credit', 'debit'] as const;
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const NETWORKS = ['visa', 'mastercard', 'rupay', 'amex', 'other'] as const;
export type Network = (typeof NETWORKS)[number];

export type BaseCard = {
  /** UUID */
  id: string;
  type: CardType;
  nickname: string;
  issuer: string;
  /** Colour preset key. Unknown keys fall back to the first preset on display. */
  colour: string;
  /** Optional free-text note; omitted when empty. */
  note?: string;
  /** ISO 8601 timestamp */
  createdAt: string;
  /** ISO 8601 timestamp */
  updatedAt: string;
};

export type PaymentCard = BaseCard & {
  type: 'payment';
  kind: PaymentKind;
  network: Network;
  /** Exactly 4 digits, kept as a string so leading zeros survive. */
  last4: string;
  /** 1-12 */
  expiryMonth: number;
  /** Four-digit year, e.g. 2026 */
  expiryYear: number;
  /** Optional; omitted when empty. */
  nameOnCard?: string;
};

export type LoyaltyCard = BaseCard & {
  type: 'loyalty';
  loyaltyNumber: string;
};

export type Card = PaymentCard | LoyaltyCard;

export type WalletStore = { version: 1; cards: Card[] };

/** Fields assigned by the repository rather than the user. */
export type SystemField = 'id' | 'createdAt' | 'updatedAt';

/** The user-editable part of a card, already trimmed and normalised. */
export type PaymentCardFields = Omit<PaymentCard, SystemField>;
export type LoyaltyCardFields = Omit<LoyaltyCard, SystemField>;
export type CardFields = PaymentCardFields | LoyaltyCardFields;

/**
 * Raw form values as typed by the user. Every value is a string (selects use
 * '' for "nothing chosen"); expiry is the "MM/YY" text.
 */
export type CardDraft = {
  type: CardType;
  nickname?: string;
  issuer?: string;
  colour?: string;
  note?: string;
  // payment only
  kind?: string;
  network?: string;
  last4?: string;
  expiry?: string;
  nameOnCard?: string;
  // loyalty only
  loyaltyNumber?: string;
};

export type DraftField = Exclude<keyof CardDraft, 'type'>;

export const COMMON_FIELDS = ['nickname', 'issuer', 'colour', 'note'] as const satisfies readonly DraftField[];
export const PAYMENT_FIELDS = ['kind', 'network', 'last4', 'expiry', 'nameOnCard'] as const satisfies readonly DraftField[];
export const LOYALTY_FIELDS = ['loyaltyNumber'] as const satisfies readonly DraftField[];

/** Field-level error messages keyed by draft field name. */
export type FieldErrors = Partial<Record<DraftField, string>>;
