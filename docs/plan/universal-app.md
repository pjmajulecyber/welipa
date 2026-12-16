# Welipa: universal consumer app plan

Status: in progress on `claude/happy-keller-d85pp4`. This extends the existing app; nothing is rebuilt.

## 1. What exists (inspection, 2026-12-16)

| Area | Today | Where |
| --- | --- | --- |
| Stack | Expo SDK 58, Expo Router (js-tabs), TanStack Query, Zustand, Zod, i18next (en, sw), jest + RNTL | `package.json` |
| Navigation | 5 tabs: Home, Accounts, Transfer, Activity, Profile. Custom `TabBar` styled from the Home reference | `app/(tabs)`, `src/components/TabBar.tsx` |
| API | `ApiClient` interface → `createClient` (Zod-validated) → `http/` or `mock/` transport. Mock backend persisted under `welipa.mockdb.v1` | `src/api` |
| Money movement | Quote → Review (idempotency key) → create transfer → authorise in provider → status script. Exactly-once, Checking on timeout, status mapping in one file | `src/features/transfers` |
| Accounts | Linked mobile money / bank accounts, consent, ownership check, capabilities decide actions | `src/features/accounts` |
| Providers | Directory registry (TZ, KE, UG, RW), search, discovery statuses, Request a provider | `src/features/providers` |
| Home | Purple balance card (per-currency subtotals), account cards, attention card, quick actions. Receive / Scan / Wallet are "coming soon" sheets | `src/features/home` |
| Activity | Transfer list with status filters, detail, receipt (print/share), report a problem | `src/features/activity` |
| Profile | Details, KYC, security (passcode, biometrics, devices), notifications, permissions, language, help | `src/features/profile` |
| Wallet | Design only: `FEATURE_WALLET` shows a card that says the wallet isn't available | `src/lib/features.ts` |

Missing: wallet, receive, QR scan, merchant payments, cards, payments hub, Welipa-user sends, beneficiaries,
activity categories / export, provider detail pages, Kenya-first configuration.

## 2. Decisions

1. **Wallet custody.** The project rule was "Welipa never holds customer money". The wallet is built as a
   *backend-reported* product: balances, pending funds, limits and statements come from the server, which
   must hold them with a licensed e-money issuer / partner bank. The app never computes a wallet balance.
   In http mode the wallet appears only if the backend returns one (`GET /wallet` → 404 = not offered).
2. **Funding sources** share one id space and carry an explicit `sourceKind` (`ACCOUNT | WALLET | CARD`).
   Existing transfers default to `ACCOUNT`, so saved data and the existing screens keep working.
3. **New destinations**: `WELIPA_USER`, `MERCHANT`, `WALLET` (add money). Withdraw = wallet → own account.
   Every payment still goes quote → review → idempotent submit → provider authorisation → server status.
4. **Cards** are added only through the card processor's hosted page (PCI scope stays with the processor).
   The app never has a card-number or CVV field; it receives a token reference, brand, last 4 and expiry.
   Demo mode simulates the processor with test cards; nothing is typed.
5. **QR**: the app validates the format locally (EMVCo TLV + CRC for KE-QR; `welipa:` URIs), then asks the
   backend to resolve it. Only server-verified details are shown before confirmation.
6. **Kenya first**: market config defaults to KE / KES / Africa/Nairobi / +254. The demo backend gains a Kenyan
   demo customer (default) with M-PESA, KCB, Equity and a KES wallet; the Tanzanian demo customer, accounts,
   logos and tests are kept and selectable in developer tools.
7. **Navigation**: Home, Payments, Cards, Activity, Profile. Accounts moves under Home ("Manage all") and Profile
   ("Linked accounts"); the Send flow keeps its `/transfer` URLs and moves into the Payments hub.
8. **Status labels** keep the single mapping file; customer labels become Pending (approval), Processing,
   Successful, Failed, Reversed, plus the existing Checking (timeouts) and Expired.

## 3. Phases (each one committed with tests)

1. Market config, schemas, `ApiClient` additions, mock backend (Kenyan demo customer, wallet, cards, merchants, QR, beneficiaries, payment requests, incoming payments)
2. Navigation (five tabs) and the Payments hub
3. Wallet: overview, add money, withdraw, history, statements, limits, verification
4. Send: Welipa users, beneficiaries, recent recipients, institution picker, wallet/card sources, status labels
5. Receive: Welipa ID, QR, request an amount, share
6. Scan & Pay: scanner, QR validation, merchant resolution, eligible methods only, review, receipt
7. Cards: list, add (hosted), default, remove, preferences
8. Activity: categories, search, dates, status, payment method, export statement
9. Profile & directory: linked accounts, providers, devices, limits, privacy; provider / bank detail pages
10. Home dashboard: wallet available/pending, five actions, recent activity, frequent recipients, spending summary

## 4. Backend contracts needed (mock implements them now)

`GET /wallet`, `GET /wallet/transactions`, `GET /wallet/limits`, `POST /wallet/statements`,
`GET /recipients/lookup?handle=`, `GET|POST|DELETE /beneficiaries`, `GET /me/receive`, `POST /payment-requests`,
`POST /qr/resolve`, `GET /merchants/{id}/payment-options`, `GET /cards`, `POST /cards/enrollments`,
`GET /cards/enrollments/{id}`, `POST /cards/{id}/default`, `DELETE /cards/{id}`, `PATCH /cards/preferences`,
`POST /statements` (activity export), `POST /payment-options` (which sources can pay a destination),
`GET /wallet/payout-accounts?currency=` (where a withdrawal may go), `GET /insights/spending?from=` (successful
payments out, totalled per currency and kind). Quote/transfer bodies gain `sourceKind`, new destination types,
`kind` and `direction`; transfer filters gain `sourceKind` and `rail`.

## 5. Status (all ten phases built, 2026-12-16)

Each phase is on `claude/happy-keller-d85pp4` with tests (`npm run check`: 21 suites, 168 tests).

What is demo-only and must be replaced before launch:

- **Data.** Everything comes from the in-memory mock (`EXPO_PUBLIC_API_MODE=mock`). The http client implements the
  same `ApiClient` and calls the endpoints above; none of them exist on a real backend yet.
- **Wallet.** Needs an e-money issuer or partner bank (in Kenya, CBK authorisation). Kill switch:
  `EXPO_PUBLIC_WALLET=off`.
- **Cards.** The demo processor page (`welipa-demo-processor://`) is a developer screen. A real PCI DSS processor
  must host enrolment over https; the app only ever receives a token reference, brand, last 4 and expiry.
- **KE-QR.** The demo merchant codes use a made-up GUID (`ke.welipa.demo`). Real codes need the CBK KE-QR
  specification and a scheme/acquirer agreement; the parser and CRC check are standard EMVCo.
- **Demo QR codes** and the demo processor appear only when developer tools are on.
- **T-Kash** is listed as "Coming soon": no confirmed integration.
- **Logos** are trademarks; written permission is needed from each provider before release.

