# CLAUDE.md — Card Wallet

Browser-only card wallet (payment and loyalty cards) stored in localStorage under one key,
`card-wallet`, as a version-1 `WalletStore` JSON document. The planned stack is React + strict
TypeScript + Vite with React Router's data router (`createBrowserRouter`), one bundle, no backend.

## Current state

Only **card-rules** exists so far (`src/card-rules/`). React, Vite and the UI/repository are not
set up yet — the first UI or repository ticket should add `vite`, `react`, `react-dom`,
`react-router-dom` (and a jsdom/Testing Library setup for Vitest) and change `build` to `vite build`
(keep `tsc --noEmit` as `typecheck`).

## Commands

```sh
npm install
npm test          # vitest run + expiry tests re-run under 3 timezones (test:tz)
npm run typecheck # tsc --noEmit (strict)
npm run build     # currently = typecheck
```

`npm test` is what CI/the service runs. All tests must pass.

## Layout

- `src/card-rules/` — pure functions, no I/O, no DOM, no storage, no routing. Import from
  `src/card-rules` (the `index.ts` barrel).
  - `types.ts` — `Card` (= `PaymentCard | LoyaltyCard`), `WalletStore`, `CardDraft` (raw form
    strings), `CardFields` (validated, trimmed, without id/timestamps), field lists.
  - `validators.ts` — `MESSAGES` (exact error texts), per-field validators (`value => message | null`),
    `FIELD_VALIDATORS` (for blur), `validateCardDraft(draft)` (strips, validates, normalises →
    `{ok, value}` or `{ok:false, errors}` keyed by field in form order), `NOTE_HELPER_TEXT`,
    `PAYMENT_KIND_LABELS`, `NETWORK_LABELS`.
  - `strip.ts` — `fieldsForType`, `stripForType`, `cardToDraft` (pre-fill Edit).
  - `schema.ts` — `parseWalletStore(raw | null)` (null → empty wallet; failures:
    `invalid-json | unsupported-version | unknown-card-type | invalid-schema`), `checkWalletStore`,
    `isCard`, `emptyWallet`. Hand-written: keep it in step with `types.ts`.
  - `expiry.ts` — `getExpiryLabel(card, today = new Date())` → `'expired' | 'expires-soon' | null`,
    `EXPIRY_LABEL_TEXT`, `parseExpiry("MM/YY")`, `formatExpiry`.
  - `duplicates.ts` — `findDuplicateCard(candidate, cards, excludeId?)`.
  - `search.ts` — `buildSearchIndex(cards)` (memoise it), `filterCards(index, query, typeFilter)`,
    `matchesSearch`.
  - `colours.ts` — `COLOUR_PRESETS` (6), `DEFAULT_COLOUR` (first), `resolveColour(key)` (fallback).
  - `test-fixtures.ts` — `paymentCard()` / `loyaltyCard()` builders for tests.

## Rules and decisions encoded in card-rules

- Stored field names: `id, type, nickname, issuer, colour, note?, createdAt, updatedAt`; payment adds
  `kind ('credit'|'debit'), network ('visa'|'mastercard'|'rupay'|'amex'|'other'), last4 (string),
  expiryMonth (1-12), expiryYear (4 digits), nameOnCard?`; loyalty adds `loyaltyNumber`.
  Empty optional fields are omitted, not stored as `''`. A loyalty card has no payment keys.
- All text is trimmed before validation and storage. Lengths count code points.
- Expiry input is strictly `MM/YY` → year `2000 + YY`. Past dates are valid.
- Loyalty number: 4–30 of ASCII letters, digits, spaces, hyphens.
- Unknown colour keys are allowed in storage and fall back to the first preset on display;
  `validateCardDraft` stores the default for an unknown key.
- Expiry labels use the device's local calendar date: Expired from the 1st of the month after expiry;
  Expires soon from (last day of expiry month − 30 days). Loyalty cards: never.
- Duplicates: same type + issuer trimmed/lower-cased + last4, or loyalty number with spaces/hyphens
  removed and lower-cased. The warning never blocks saving.
- Search: query trimmed/lower-cased, substring of nickname or issuer only.
- Never collect a full card number, CVV or PIN.

## Conventions

- Strict TypeScript (`noUncheckedIndexedAccess` on). No schema libraries (bundle budget 100 KB gz).
- Tests live next to code as `*.test.ts` (Vitest). Prefer table-driven `it.each`. Tag `describe`
  titles with `@must`/`@should` and requirement ids where relevant.
- Date-dependent code takes `today: Date` as a parameter; tests build dates with the local
  `new Date(y, m - 1, d)` constructor.
