# Universal Money — mobile app

Customer app for **Universal Money**: connect the mobile money and bank accounts you already
have, see them in one place, and move money between them. Tanzania first.

Universal Money **does not hold customer money**. It shows accounts held at other providers
and coordinates transfers through them.

This repository is the **frontend only** (Expo + React Native + TypeScript). It runs end to end
against an in-memory mock API. There is no backend here.

> Status: **phase 1 (foundation)** — theme, shared components, navigation, i18n, typed API
> layer, mock backend and a finished Home screen. Other tabs show a "being built" notice.

## Run it

Requirements: Node 20+ (tested on 22), npm, and either the **Expo Go** app on a phone, an
Android emulator, or (macOS only) the iOS Simulator.

```bash
npm install
npm start
```

Then press `a` for Android, `i` for iOS, or scan the QR code with Expo Go. `npm run web` opens a
browser preview (used for design review only; the target is Android and iOS).

Every dependency is part of the Expo SDK 58 set, so Expo Go works. If you prefer a development
build: `npx expo run:android` / `npx expo run:ios`.

In mock mode the app signs in the demo customer (Asha, `+255 754 123 456`) automatically. This
shortcut exists only until the sign-in screens land in phase 2. A dashed **Demo data** marker
is shown on every screen in mock mode.

### Checks

```bash
npm run typecheck
npm run lint
npm test
npm run check        # all three
```

## API mode

| Variable | Values | Default |
| --- | --- | --- |
| `EXPO_PUBLIC_API_MODE` | `mock` or `http` | `mock` |
| `EXPO_PUBLIC_API_URL` | Base URL of the backend (without `/api/v1`) | — |

## Structure

```
app/                Expo Router routes only (thin)
src/api/            client.ts      ApiClient interface (what the app can ask for)
                    createClient.ts the one implementation: auth, refresh, errors, Zod validation
                    http/          fetch transport for the real backend
                    mock/          in-memory transport, fixtures, scenarios (dev only)
                    schemas/       Zod schemas and inferred types
src/features/       accounts, transfers, home, profile, … (hooks + screens)
src/components/     shared UI built on theme tokens
src/theme/          colour, type, spacing, radius tokens; light and dark
src/i18n/           en.json, sw.json
src/lib/            money, dates, phone, mask, secure storage, logger
```

Screens call feature hooks; hooks call `useApi()`. Screens never import the mock (enforced by
ESLint). Mock and HTTP share every line of client code except the transport, so pointing the app
at a real backend changes no screen.

## Connecting the real API

1. Set `EXPO_PUBLIC_API_MODE=http` and `EXPO_PUBLIC_API_URL`.
2. The backend must serve the contract under `/api/v1` with decimal **strings** for amounts and
   errors shaped `{ "error": { "code": "...", "message": "..." } }` using the codes in
   `src/api/schemas/common.ts`.
3. Every response is validated with Zod; a mismatch is logged (redacted) and shown as an error.

## Mock API

- 300–1500 ms latency; state persists between launches (AsyncStorage — fake server data only,
  never tokens).
- Providers: M-Pesa, Airtel Money, Mixx by Yas, CRDB Bank, NMB Bank.
- **The capabilities, limits, fees, connection methods and corridors in
  `src/api/mock/fixtures.ts` are invented for this demo. No integration with any of these
  providers has been confirmed.**
- Only one corridor is enabled: **M-Pesa → CRDB Bank**.
- OTP for every code entry: `123456`.
- Profile → Developer tools (dev builds only): reset demo data with accounts, or as a brand-new
  customer (shows Home's first-run state). The full scenario switcher arrives with later phases.

## Decisions on small details

- Amounts are displayed rounded half-up to the currency's display precision (TZS, KES, UGX: 0;
  USD: 2). The API keeps full precision.
- Home's balance block shows "Oldest check …" when a subtotal combines several observations.
- A currency whose accounts have no available balance is listed with "Couldn't check balance"
  instead of a total, never as 0.
- Provider names use a non-breaking hyphen so "M-Pesa" never splits across lines.
- Dates use the 24-hour clock in both languages.
- Icons: Ionicons from `@expo/vector-icons` (part of Expo).
- Extra Expo-SDK packages used beyond the brief: `@react-native-async-storage/async-storage`
  (mock persistence, preferences), `@react-native-community/netinfo` (offline state),
  `@expo-google-fonts/figtree`, `expo-crypto` (UUIDs for idempotency keys), plus
  `expo-clipboard`, `expo-print`, `expo-sharing`, `expo-haptics` reserved for later phases.

## Needs backend contract

These are in `ApiClient` and mocked, but have no agreed endpoint:

| Feature | Mocked as |
| --- | --- |
| Notifications inbox | `GET /notifications`, `POST /notifications/{id}/read` |
| Notification settings | `GET/PATCH /me/notification-settings` |
| Account alias | `PATCH /accounts/{id}` `{ alias }` |
| Default account | `POST /accounts/{id}/default` |
| Consent management | `GET/PUT /accounts/{id}/consent` |
| Fresh balance check | `GET /accounts/{id}/balance?refresh=true` |
| Enabled corridors | `sendDestinations` in `GET /providers/{id}/capabilities` |
