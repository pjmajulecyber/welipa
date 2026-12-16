# Welipa — mobile app

Customer app for **Welipa**: connect the mobile money and bank accounts you already
have, see them in one place, and move money between them. Tanzania first.

Welipa **does not hold customer money**. It shows accounts held at other providers
and coordinates transfers through them. Customers approve every payment in their
provider's own prompt or app; Welipa never asks for a PIN or bank password.

This repository is the **frontend only** (Expo SDK 58, React Native, strict TypeScript).
It runs end to end against an in-memory mock API. There is no backend here.

> **Logo is a placeholder.** The plum rounded square with a white "W"
> (`assets/branding/welipa-mark.svg`) is a stand-in. Real branding is still needed.
> Regenerate the icon, adaptive icon, splash and favicon from the SVG with `npm run branding`.

## Ways to run it

### 1. Web preview (no phone, no setup beyond Node)

```bash
npm install
```

```bash
npm run preview
```

Then open <http://localhost:8081>. `npm run preview` exports the web build to `dist/`
(`expo export --platform web`) and serves it with a tiny dependency-free server
(`scripts/serve-web.js`). For live reload while editing, use `npm run web` instead.

The preview is a **development** export, so the dev-only sign-in shortcut and Developer tools
are available. It is for design review; Android and iOS are the real targets.

Web-only fallbacks, each marked `WEB PREVIEW ONLY` in the code:

| Native feature | On web |
| --- | --- |
| `expo-secure-store` (tokens, passcode hash, pending transfer) | `sessionStorage`; cleared when the tab closes. Not secure; never used in a native build |
| Biometric unlock | Reported as unavailable; the passcode is used |
| Camera for KYC documents | File picker |
| Sharing a receipt PDF | Browser print dialog (save as PDF there) |
| Switch and text input styling | Small style fixes for react-native-web |

### 2. Expo Go on your phone

Install **Expo Go** from the Play Store or App Store, put the phone on the same Wi-Fi as your
computer, then:

```bash
git clone https://github.com/pjmajulecyber/welipa.git && cd welipa
```

```bash
npm install
```

```bash
npx expo start
```

Scan the QR code (Android: with Expo Go; iPhone: with the Camera app).

If the QR code doesn't connect (different networks, office Wi-Fi, VPN), use tunnel mode, which
routes through Expo's servers instead of your local network:

```bash
npx expo start --tunnel
```

Expo Go runs a development build in mock mode, so you get the sign-in shortcut and Developer tools.

### 3. Android APK (installable, mock mode)

`eas.json` has a `preview` profile that builds an installable APK with
`EXPO_PUBLIC_API_MODE=mock`. It needs a free Expo account; the build runs on Expo's servers.

```bash
npm install -g eas-cli
```

```bash
eas login
```

```bash
eas build --profile preview --platform android
```

On the first run EAS asks to create a project and to generate an Android keystore: answer yes to
both. When the build finishes, EAS prints a link and a QR code. Open it on the phone, download
the APK and install it (allow "install unknown apps" for your browser when Android asks).

The APK is a **release build**: there is no sign-in shortcut and no Developer tools, exactly as in
production. To sign in:

- **Existing demo customer:** "I already have an account" → `+255 754 123 456` → code `123456`
  → choose a passcode. Asha's accounts and history are there.
- **New customer:** "Get started" with any other number → code `123456`.

The scenario is always "Success" in the APK, because the switcher is a dev tool.

### Checks

```bash
npm run check
```

That runs `typecheck` (tsc), `lint` (ESLint, Expo config) and `test` (Jest + React Native
Testing Library). Each also runs on its own: `npm run typecheck`, `npm run lint`, `npm test`.

## Structure

```
app/                Expo Router routes only (thin: each renders a feature screen)
  (onboarding)/     welcome, language
  (auth)/           phone, otp, passcode-setup, biometrics, unlock, locked, session-expired
  (tabs)/           index (Home), accounts, transfer, activity, profile
  accounts/ transfer/ activity/ profile/ kyc/   stacked screens
  dev.tsx           Developer tools (dev builds + mock mode only)
src/api/            client.ts       ApiClient interface (everything the app can ask for)
                    createClient.ts the one implementation: auth, token refresh, errors, Zod validation
                    http/           fetch transport for the real backend
                    mock/           in-memory transport, fixtures, scenarios (dev only)
                    schemas/        Zod schemas and inferred types
src/features/       auth, kyc, accounts, transfers, activity, profile, home (hooks + screens)
src/components/     shared UI built on theme tokens
src/theme/          colour, type, spacing, radius tokens; light and dark
src/i18n/           en.json, sw.json
src/lib/            money, dates, phone, mask, secure storage, logger
src/dev/            dev-tools flag
assets/branding/    source SVG for every icon and splash image
docs/               swahili-review.md (generated: npm run i18n:review)
```

Screens call feature hooks; hooks call `useApi()`. Screens never import the mock (enforced by
ESLint). Mock and HTTP share every line of client code except the transport, so pointing the app
at a real backend changes no screen.

## Sign-in and sessions

- Welcome → language → phone (+255 default; Kenya and Uganda selectable; stored as E.164) → OTP
  (resend timer, paste, SMS autofill where the platform allows) → **Welipa passcode** (6 digits,
  with a warning not to reuse a mobile money PIN; trivial sequences refused) → optional biometrics.
- The passcode is hashed (SHA-256 with a random salt) and kept in secure storage, never sent
  anywhere. Five wrong attempts lock entry for 5 minutes; "Forgot passcode" signs in again with an
  OTP.
- The app locks after 1 minute in the background. An expired session goes to a "session ended"
  screen; the customer signs in again with an OTP and keeps their passcode.
- Tokens live in `expo-secure-store` only (never AsyncStorage), are refreshed once on
  `SESSION_EXPIRED`/`UNAUTHORIZED`, and are never logged.
- **Dev-only shortcut** "Skip sign-in as demo customer (Asha)" appears on Welcome only when
  `__DEV__` is true **and** `EXPO_PUBLIC_API_MODE=mock`. Tests in `src/dev/__tests__` prove it is
  absent in production builds and in http mode.

## API mode

| Variable | Values | Default |
| --- | --- | --- |
| `EXPO_PUBLIC_API_MODE` | `mock` or `http` | `mock` |
| `EXPO_PUBLIC_API_URL` | Base URL of the backend (without `/api/v1`) | — |

## Mock API and scenarios

- 300–1500 ms latency on every call. State persists between launches in AsyncStorage (fake server
  data only, never tokens).
- Providers: M‑Pesa, Airtel Money, Mixx by Yas, CRDB Bank, NMB Bank.
- **The capabilities, limits, fees, connection methods and corridors in
  `src/api/mock/fixtures.ts` are invented for this demo. No integration with any of these
  providers has been confirmed.**
- Only one corridor is enabled: **M‑Pesa → CRDB Bank**. Everything else shows why it is not offered.
- Repeating `POST /transfers` with the same `Idempotency-Key` returns the same transfer.
- OTP for every code entry: `123456`. Demo customer: Asha Mussa, `+255 754 123 456`.
- A dashed **Demo data** marker is shown on every screen in mock mode (also on receipts).

**Profile → Developer tools** (development builds in mock mode only) switches the scenario and
resets the data, either to Asha with accounts or to a brand-new customer.

| Scenario | What happens |
| --- | --- |
| `success` | Everything works. Transfers complete in about 12 seconds |
| `insufficient_funds` | M‑Pesa rejects the payment after approval → Not completed, with the reason |
| `invalid_destination` | New recipients can't be found by the bank |
| `provider_unavailable` | M‑Pesa doesn't respond: balances, quotes and connecting fail |
| `timeout_then_success` | The reply to Send is lost → Checking; confirmed successful after about 40 s |
| `timeout_then_failed` | The reply to Send is lost → Checking; confirmed not completed after about 40 s |
| `authorization_expired` | The approval prompt is never answered; the transfer expires |
| `quote_expired` | Prices last 15 s and the next one costs more → back to Review with changes highlighted |
| `reversal` | The bank returns the payment: Completed → Reversal in progress → Reversed |
| `balance_unavailable` | Balance checks fail; last known balances are shown with their age |
| `offline` | Every request fails as if the phone had no connection |
| `session_expired` | The session ends on the next request → refresh fails → "Session ended" |
| `kyc_rejected` | Identity checks are rejected with a reason; the customer can try again |

`src/api/__tests__/scenarios.test.ts` drives each scenario through the real `ApiClient`.

## Connecting the real API

1. Set `EXPO_PUBLIC_API_MODE=http` and `EXPO_PUBLIC_API_URL`, e.g. in `.env` or in an EAS profile.
2. The backend must serve the contract under `/api/v1` with decimal **strings** for amounts and
   errors shaped `{ "error": { "code": "...", "message": "..." } }` using the codes in
   `src/api/schemas/common.ts`.
3. Every response is validated with Zod; a mismatch is logged (redacted) and shown as an error,
   never silently accepted.
4. `POST /transfers` sends the `Idempotency-Key` header. The app retries with the same key after a
   timeout, so the backend must return the original transfer for a repeated key.
5. Still to do in `src/api/http/transport.ts` before production: multipart upload for
   `/kyc/documents` (the mock takes JSON with a local URI), certificate pinning, and request
   signing if the backend requires it.

### Needs backend contract

These are in `ApiClient` and mocked, but have no agreed endpoint or field yet:

| Feature | Mocked as |
| --- | --- |
| Notifications inbox | `GET /notifications`, `POST /notifications/{id}/read` |
| Notification settings | `GET/PATCH /me/notification-settings` |
| Account alias | `PATCH /accounts/{id}` `{ alias }` |
| Default account | `POST /accounts/{id}/default` |
| Consent management | `GET/PUT /accounts/{id}/consent` |
| Start ownership verification (send the code) | `POST /accounts/{id}/verification` |
| Fresh balance check | `GET /accounts/{id}/balance?refresh=true` |
| Enabled corridors | `sendDestinations` in `GET /providers/{id}/capabilities` |
| How the customer approves | `authorizationMethod` (`USSD_PUSH`, `PROVIDER_APP`, …) on a transfer |
| Push notifications | Not implemented; only the in-app inbox exists |

## Decisions on small details

- Amounts are displayed rounded half-up to the currency's display precision (TZS, KES, UGX: 0;
  USD: 2). The API keeps full precision. Input never accepts decimals for TZS.
- Home's balance block shows "Oldest check …" when a subtotal combines several observations, and
  "from 2 of 4 accounts" when some accounts can't report a balance.
- A currency whose accounts have no available balance is listed with "Couldn't check balance"
  instead of a total, never as 0.
- **Idempotency:** the key is made when Review opens and saved to secure storage with the full
  request before Send. After a timeout, offline, 5xx or unknown error the app shows Checking and
  retries with the same key (3, 5, 10, 20, 30 s). The key is replaced only after a definite refusal
  (validation, insufficient funds and so on), which is a new intent. On launch or return to the
  foreground the app finishes any pending submission before anything else.
- **Offline on Send** is treated as uncertain (Checking), not as "not sent", because the request
  may have left the phone before the connection dropped.
- **Prices:** if the fee, route or expiry changes after Review, the customer stays on Review with
  each changed line marked "Changed · Was …" and must confirm again.
- Status polling backs off with time since the last change: every 2 s for 45 s, 5 s up to 2 min,
  15 s up to 10 min, then 30 s.
- Receipts are only offered for Completed transfers. They are generated as HTML → PDF
  (`expo-print`) and shared with `expo-sharing`; their footer says Welipa never held the money.
- First and last name are locked once identity checks are approved.
- The mock is single-tenant: one customer per install. "Reset demo data" switches between Asha
  and a new customer.
- Provider names use a non-breaking hyphen so "M‑Pesa" never splits across lines.
- Dates use the 24-hour clock in both languages (to be confirmed by a Swahili reviewer).
- Icons: Ionicons from `@expo/vector-icons`. Providers are shown as neutral monograms, not logos.
- Elements from the visual mockup that were **not** adopted because they conflict with the brief:
  a "wallet" balance and Add Money/Withdraw (Welipa holds no money), confetti and a big success
  tick, gradients, provider logos, and a single total across accounts.

### Dependencies added beyond the brief

All are part of the Expo SDK and installed with `npx expo install`:
`@react-native-async-storage/async-storage` (mock persistence, preferences),
`@react-native-community/netinfo` (offline banner), `@expo-google-fonts/figtree`,
`expo-crypto` (idempotency keys, passcode hashing), `expo-image-picker` (ID photos),
`expo-clipboard` (copy references), `expo-print` and `expo-sharing` (receipts),
`expo-haptics` (keypad feedback).

## Open questions

1. Which providers and corridors are actually available, and with which capabilities? Everything
   in the mock fixtures is invented.
2. Which authorization method does each provider use (USSD push, provider app, OTP)? The status
   screen's instructions depend on it.
3. Fee model: who charges the fee (Welipa, the sending provider, both) and is it shown per leg?
4. Limits per transaction, per day and per KYC tier.
5. How long the backend keeps an `Idempotency-Key`, and what it returns for a reused key with a
   different body.
6. Dispute process and the times we can promise customers.
7. Whether Kenya and Uganda numbers should be able to register at launch, or only be shown.
8. Swahili review: see `docs/swahili-review.md`.
9. Real branding (logo, colours confirmation) — the current mark is a placeholder.
