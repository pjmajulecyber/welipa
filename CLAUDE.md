# Welipa — mobile app (frontend only)

Expo + React Native + TypeScript (strict). One app for Android and iOS that shows a
customer's existing mobile money and bank accounts and coordinates transfers through
those providers. **Welipa never holds customer money.** The optional Welipa Wallet is e-money held by a
licensed issuer and reported by the backend; the app never computes balances. No backend lives here.

## Commands

```bash
npm install
npm start                 # Expo dev server (mock API by default)
npm run typecheck         # tsc --noEmit
npm run lint              # eslint (expo config)
npm test                  # jest + React Native Testing Library
npm run check             # typecheck + lint + test
npm run preview           # export web build to dist/ and serve it on :8081
npm run i18n:review       # regenerate docs/swahili-review.md after editing sw.json
npm run branding          # regenerate icons/splash/favicon from assets/branding/welipa-mark.svg
```

Always add Expo packages with `npx expo install <pkg>` (in this sandbox `EXPO_OFFLINE=1 npx expo install`).
`EXPO_PUBLIC_API_MODE=mock|http` picks the API implementation (default `mock`).

## Structure

```
app/            Expo Router routes only. Keep them thin: render a feature screen.
src/api/        client.ts (ApiClient interface), createClient.ts (shared impl, Zod-validated),
                http/ (fetch transport), mock/ (in-memory transport, fixtures, scenarios),
                schemas/ (Zod schemas + inferred types)
src/features/   auth, kyc, accounts, transfers, activity, profile, home (hooks + screens)
src/components/ shared UI
src/theme/      tokens (colour, type, spacing, radius) and ThemeProvider
src/i18n/       en.json, sw.json
src/lib/        money, dates, phone, mask, secure storage, logger
```

Screens call feature hooks; hooks call `ApiClient` via `useApi()`. **Screens never import `src/api/mock`.**

## Rules that must never be broken

1. Never ask for, display, store or log a mobile money PIN, bank password or card PIN. Authorization happens in the provider's own flow.
2. Never claim money has arrived unless status is `SUCCESSFUL`.
3. A timeout is not a failure: show "Checking", say checks continue, warn not to send again.
4. One intent = one payment. Idempotency key generated at Review, persisted before submit, reused on every retry. Submit disabled while in flight.
5. Money is never a float. Decimal strings in the API, `Decimal` in code, all formatting through `formatMoney(amount, currency)`. TZS has no decimals.
6. Balances are observations: always show last checked; unsupported → say so; never show 0 or blank.
7. Never add different currencies together. One subtotal per currency, say how many accounts it includes.
8. Capabilities decide what is offered. Missing capability → action hidden/disabled with a one-line reason.
9. Nothing changes after approval: if fee, route or expiry changes after Review, go back to Review with the change highlighted.
10. Mask account identifiers by default. Never log tokens, phone numbers or account references (use `src/lib/logger`).

Other conventions: all user-facing text in `src/i18n/*.json`; transfer status → customer label mapping lives only in
`src/features/transfers/status.ts`; every data screen handles loading, empty, error, offline and partial data.
No UI kit, no gradients/glass/emoji icons. Theme tokens only — no hard-coded colours in screens.
