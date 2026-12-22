# Card Wallet

A browser-only wallet for keeping reference records of your payment cards (credit or debit) and
loyalty cards. Cards stay in your browser's local storage; nothing is sent anywhere, and the app
never asks for a full card number, CVV or PIN — only the last four digits of a payment card.

## What is here today

The card rules library (`src/card-rules`): pure TypeScript functions that the app's screens and
storage layer share:

- field validation with the exact error messages shown to users (nickname, issuer, credit/debit,
  network, last four digits, MM/YY expiry, name on card, loyalty number, colour, note);
- dropping fields that don't apply to the chosen card type;
- checking that a stored wallet document is a valid version-1 wallet;
- "Expires soon" and "Expired" labels, computed from the device's local date;
- duplicate-card matching (same type, issuer and digits);
- live search matching on nickname or issuer;
- the six colour presets with a fallback for unknown values.

The screens and the storage module are not built yet, so there is nothing to open in a browser.

## Stack

TypeScript (strict) and Vitest. No runtime dependencies.

## Requirements

- Node.js 20 or newer, npm 9 or newer. No services or environment variables are needed.

## Install

```sh
npm install
```

## Test

```sh
npm test
```

This runs the whole suite, then re-runs the expiry-label tests in three timezones
(UTC+14, UTC−11 and UTC+5:30) to check that labels follow the local date.

## Build

```sh
npm run build
```

This type-checks the project (`tsc --noEmit`); there is no bundled output yet.
