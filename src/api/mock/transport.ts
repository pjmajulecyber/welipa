import { Decimal } from 'decimal.js';

import { ApiError } from '../errors';
import {
  type Account,
  type Balance,
  ConnectAccountRequestSchema,
  CardPreferencesSchema,
  CreateTransferRequestSchema,
  PaymentRequestInputSchema,
  QrResolveRequestSchema,
  SourceOptionsRequestSchema,
  SaveBeneficiaryRequestSchema,
  StatementRequestSchema,
  DisputeRequestSchema,
  ProviderRequestInputSchema,
  KycDocumentUploadSchema,
  KycStartRequestSchema,
  LoginRequestSchema,
  type OtpChallenge,
  type Permission,
  QuoteRequestSchema,
  RecoveryRequestSchema,
  RegisterRequestSchema,
  type Tokens,
  type Transfer,
  UpdateMeRequestSchema,
  VerifyAccountRequestSchema,
  VerifyPhoneRequestSchema,
} from '../schemas';
import type { Transport, TransportRequest, TransportResponse } from '../transport';
import { loadDb, type MockDb, type MockTransfer, scheduleSave } from './db';
import { HttpError, nanoid, ok, parse } from './http';
import { advance, anchor, scriptFor } from './engine';
import {
  buildQuote,
  findMerchant,
  findUser,
  maskedPhoneOf,
  merchantSummary,
  paymentOptions,
  payoutAccounts,
  publicBeneficiary,
  sourceOptions,
  rememberRecipient,
  resolveDestination,
  sourceProviderOf,
  walletLimits,
} from './payments';
import { buildSeed, emptyWallet } from './seed';
import { describeTransfer, publicWallet, syncLedger, walletIdFor } from './wallet';
import { parseEmvQr } from '@/lib/qr/emv';
import { parseWelipaQr, personQr } from '@/lib/qr/welipa';
import { CONNECTION_METHODS, DEMO_QR_GUID, MERCHANTS, WELIPA_USERS, destinationExists, MOCK_OTP, PROVIDER_CAPABILITIES, providerCapabilities, PROVIDERS, seedAccountTransactions } from './fixtures';

/**
 * In-memory backend that speaks the same JSON as the real API. Selected with
 * EXPO_PUBLIC_API_MODE=mock (the default). Never imported by screens or features.
 */

export type MockOptions = {
  /** [min, max] latency in ms. Default 300–1500. */
  latency?: [number, number];
  now?: () => number;
};

const ACCESS_TTL = 15 * 60_000;
const QUOTE_TTL = 120_000;
const QUOTE_TTL_SHORT = 15_000;
const AUTH_TTL = 5 * 60_000;

function issueTokens(sessionId: string, now: number): Tokens {
  const exp = now + ACCESS_TTL;
  return { accessToken: `mock-at.${sessionId}.${exp}`, refreshToken: `mock-rt.${sessionId}`, accessTokenExpiresAt: new Date(exp).toISOString() };
}

function challenge(db: MockDb, phone: string, purpose: 'register' | 'login' | 'recovery', now: number): OtpChallenge {
  const id = `ch-${nanoid()}`;
  const expiresAt = new Date(now + 5 * 60_000).toISOString();
  db.challenges[id] = { phone, purpose, expiresAt };
  return { challengeId: id, resendAfterSeconds: 30, expiresAt, codeLength: 6 };
}

/** Account capabilities = provider capabilities limited by access level and granted permissions. */
export function effectiveCapabilities(providerId: string, accessLevel: Account['accessLevel'], permissions: Permission[]) {
  const caps = PROVIDER_CAPABILITIES[providerId] ?? [];
  if (accessLevel === 'CONNECTED') return [];
  return caps.filter((c) => {
    if (c === 'BALANCE_INQUIRY') return permissions.includes('VIEW_BALANCE');
    if (c === 'TRANSACTION_HISTORY') return permissions.includes('VIEW_TRANSACTIONS');
    if (['WALLET_TO_WALLET', 'WALLET_TO_BANK', 'BANK_TO_WALLET', 'BANK_TO_BANK', 'REFUND'].includes(c)) {
      return accessLevel === 'TRANSACTION_ENABLED' && permissions.includes('INITIATE_PAYMENTS');
    }
    return true;
  });
}

function balanceFor(db: MockDb, account: Account, now: number, refresh: boolean): Balance {
  if (!account.capabilities.includes('BALANCE_INQUIRY')) {
    return { status: 'UNSUPPORTED', accountId: account.id, currency: account.currency };
  }
  const rec = db.balances[account.id];
  const providerDown = db.scenario === 'provider_unavailable' && account.providerId === 'mpesa-tz';
  if (db.scenario === 'balance_unavailable' || providerDown) {
    return {
      status: 'UNAVAILABLE',
      accountId: account.id,
      currency: account.currency,
      lastKnown: rec ? { available: rec.available, asOf: rec.asOf } : null,
      reason: 'The provider did not respond.',
    };
  }
  if (!rec || refresh) {
    const available = rec?.available ?? (account.currency === 'USD' ? '0.00' : '0');
    db.balances[account.id] = { available, asOf: new Date(now).toISOString() };
    scheduleSave();
  }
  const cur = db.balances[account.id] as { available: string; asOf: string };
  return { status: 'AVAILABLE', accountId: account.id, currency: account.currency, available: cur.available, asOf: cur.asOf };
}

function publicTransfer(t: MockTransfer): Transfer {
  const { script, scriptAnchored, ...rest } = t;
  return rest;
}

type Ctx = { db: MockDb; now: number; req: TransportRequest; params: string[] };
type Handler = (ctx: Ctx) => TransportResponse | Promise<TransportResponse>;
type Route = { method: TransportRequest['method']; pattern: RegExp; auth: boolean; handler: Handler };

const routes: Route[] = [];
function route(method: Route['method'], path: string, handler: Handler, auth = true) {
  const pattern = new RegExp('^' + path.replace(/\{[^}]+\}/g, '([^/]+)') + '$');
  routes.push({ method, pattern, auth, handler });
}

function findAccount(db: MockDb, id: string): Account {
  const a = db.accounts.find((x) => x.id === id);
  if (!a) throw new HttpError(404, 'NOT_FOUND');
  return a;
}

/**
 * Server-side notifications when a transfer reaches a state the customer must know about.
 * Wording follows the app's rules: "arrived" only for SUCCESSFUL; Checking warns not to resend.
 */
const NOTIFY: Record<string, { en: [string, string]; sw: [string, string] }> = {
  SUCCESSFUL: { en: ['Transfer completed', '{amount} reached {to}.'], sw: ['Muamala umekamilika', '{amount} zimefika {to}.'] },
  REJECTED: {
    en: ['Transfer not completed', '{amount} to {to} did not go through. No money left your account.'],
    sw: ['Muamala haukukamilika', '{amount} kwenda {to} hazikutumwa. Hakuna pesa iliyotoka kwenye akaunti yako.'],
  },
  FAILED: {
    en: ['Transfer not completed', '{amount} to {to} did not go through. No money left your account.'],
    sw: ['Muamala haukukamilika', '{amount} kwenda {to} hazikutumwa. Hakuna pesa iliyotoka kwenye akaunti yako.'],
  },
  EXPIRED: {
    en: ['Transfer expired', '{amount} to {to} was not approved in time. No money left your account.'],
    sw: ['Muamala umeisha muda', '{amount} kwenda {to} haikuidhinishwa kwa wakati. Hakuna pesa iliyotoka kwenye akaunti yako.'],
  },
  UNKNOWN: { en: ['Checking a transfer', "We are still confirming {amount} to {to}. Please don't send it again."], sw: ['Tunaangalia muamala', 'Bado tunathibitisha {amount} kwenda {to}. Tafadhali usitume tena.'] },
  REVERSED: { en: ['Transfer reversed', '{amount} was returned to your account.'], sw: ['Muamala umerudishwa', '{amount} zimerudishwa kwenye akaunti yako.'] },
};

function notifyTransfer(db: MockDb, t: MockTransfer, before: string, now: number) {
  if (t.status === before || !db.notificationSettings.transferUpdates) return;
  const m = NOTIFY[t.status];
  if (!m) return;
  const lang = db.user?.language === 'sw' ? 'sw' : 'en';
  const to = t.destination.name ?? `${PROVIDERS.find((p) => p.id === t.destination.providerId)?.name ?? ''} ${t.destination.maskedIdentifier}`;
  const amount = `${t.currency} ${new Decimal(t.amount).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const [title, body] = m[lang];
  db.notifications.unshift({
    id: `n-${nanoid()}`,
    kind: 'TRANSFER',
    title,
    body: body.replace('{amount}', amount).replace('{to}', to.trim()),
    transferId: t.id,
    accountId: null,
    read: false,
    createdAt: new Date(now).toISOString(),
  });
}

function advanceAndNotify(db: MockDb, t: MockTransfer, now: number): boolean {
  const before = t.status;
  const changed = advance(t, now);
  if (changed) {
    notifyTransfer(db, t, before, now);
    syncLedger(db, t, describeTransfer);
  }
  return changed;
}

function findTransfer(db: MockDb, id: string, now: number): MockTransfer {
  const t = db.transfers.find((x) => x.id === id);
  if (!t) throw new HttpError(404, 'NOT_FOUND');
  if (advanceAndNotify(db, t, now)) scheduleSave();
  return t;
}

// ---------- Auth ----------

route(
  'POST',
  '/auth/register',
  ({ db, req, now }) => {
    const body = parse(RegisterRequestSchema, req.body);
    return ok(challenge(db, body.phone, 'register', now));
  },
  false,
);

route(
  'POST',
  '/auth/login',
  ({ db, req, now }) => {
    const body = parse(LoginRequestSchema, req.body);
    if (!db.user || db.user.phone !== body.phone) throw new HttpError(404, 'NOT_FOUND', 'No account for this number');
    return ok(challenge(db, body.phone, 'login', now));
  },
  false,
);

route(
  'POST',
  '/auth/recovery',
  ({ db, req, now }) => {
    const body = parse(RecoveryRequestSchema, req.body);
    return ok(challenge(db, body.phone, 'recovery', now));
  },
  false,
);

route(
  'POST',
  '/auth/verify-phone',
  ({ db, req, now }) => {
    const body = parse(VerifyPhoneRequestSchema, req.body);
    const ch = db.challenges[body.challengeId];
    if (!ch || Date.parse(ch.expiresAt) < now) throw new HttpError(410, 'INVALID_OTP', 'Code expired');
    if (body.code !== MOCK_OTP) throw new HttpError(400, 'INVALID_OTP', 'Wrong code');
    delete db.challenges[body.challengeId];
    let isNewUser = false;
    if (!db.user || db.user.phone !== ch.phone) {
      isNewUser = true;
      db.user = {
        id: `user-${nanoid()}`,
        phone: ch.phone,
        firstName: null,
        lastName: null,
        email: null,
        language: 'en',
        country: ch.phone.startsWith('+254') ? 'KE' : ch.phone.startsWith('+256') ? 'UG' : 'TZ',
        kycStatus: 'NOT_STARTED',
        createdAt: new Date(now).toISOString(),
      };
      // The mock serves one customer at a time: a new number starts with empty data.
      const fresh = buildSeed('empty', now, db.scenario);
      Object.assign(db, { kyc: fresh.kyc, accounts: [], balances: {}, accountTransactions: {}, transfers: [], idempotency: {}, quotes: {}, disputes: [], notifications: [], devices: [], sessions: [] });
      // A new customer's wallet exists but can't be used until identity is verified.
      const market = db.user.country === 'KE' ? 'KE' : 'TZ';
      Object.assign(db, { market, welipaId: null, wallet: emptyWallet(market), walletEntries: [], beneficiaries: [], paymentRequests: [], qrs: {}, cards: [], cardEnrollments: [] });
    }
    const sessionId = nanoid();
    db.sessions.push(sessionId);
    db.devices = [{ id: sessionId, name: 'This phone', platform: 'android', lastActiveAt: new Date(now).toISOString(), current: true }, ...db.devices.filter((d) => !d.current)];
    if (!db.devices.some((d) => !d.current)) {
      db.devices.push({ id: 'dev-old', name: 'Tecno Spark 10', platform: 'android', lastActiveAt: new Date(now - 9 * 86_400_000).toISOString(), current: false });
    }
    return ok({ tokens: issueTokens(sessionId, now), isNewUser });
  },
  false,
);

route(
  'POST',
  '/auth/refresh',
  ({ db, req, now }) => {
    const rt = (req.body as { refreshToken?: string } | undefined)?.refreshToken ?? '';
    const sessionId = rt.split('.')[1] ?? '';
    if (db.scenario === 'session_expired' || !db.sessions.includes(sessionId)) throw new HttpError(401, 'SESSION_EXPIRED');
    return ok(issueTokens(sessionId, now));
  },
  false,
);

route('POST', '/auth/logout', ({ db, req }) => {
  const sid = sessionFrom(req);
  db.sessions = db.sessions.filter((s) => s !== sid);
  return ok({});
});

// ---------- Me ----------

route('GET', '/me', ({ db }) => {
  if (!db.user) throw new HttpError(404, 'NOT_FOUND');
  return ok({ ...db.user, kycStatus: db.kyc.status });
});
route('PATCH', '/me', ({ db, req }) => {
  if (!db.user) throw new HttpError(404, 'NOT_FOUND');
  const body = parse(UpdateMeRequestSchema, req.body);
  db.user = { ...db.user, ...body };
  return ok({ ...db.user, kycStatus: db.kyc.status });
});
route('GET', '/me/devices', ({ db, now }) => ok(db.devices.map((d) => (d.current ? { ...d, lastActiveAt: new Date(now).toISOString() } : d))));
route('DELETE', '/me/devices/{id}', ({ db, params }) => {
  const d = db.devices.find((x) => x.id === params[0]);
  if (!d) throw new HttpError(404, 'NOT_FOUND');
  if (d.current) throw new HttpError(409, 'CONFLICT', 'Use log out to remove this device');
  db.devices = db.devices.filter((x) => x.id !== params[0]);
  return ok({});
});
route('GET', '/me/notification-settings', ({ db }) => ok(db.notificationSettings));
route('PATCH', '/me/notification-settings', ({ db, req }) => {
  db.notificationSettings = { ...db.notificationSettings, ...(req.body as object), securityAlerts: true };
  return ok(db.notificationSettings);
});

// ---------- KYC ----------

function kycTick(db: MockDb, now: number) {
  const k = db.kyc;
  if ((k.status === 'SUBMITTED' || k.status === 'UNDER_REVIEW') && k.submittedAt) {
    const elapsed = now - Date.parse(k.submittedAt);
    if (elapsed > 20_000) {
      if (db.scenario === 'kyc_rejected') {
        db.kyc = { ...k, status: 'REJECTED', decidedAt: new Date(now).toISOString(), rejectionReason: 'The photo of your ID was blurred, so we could not read your name. Please take a new photo in good light.' };
      } else {
        db.kyc = { ...k, status: 'APPROVED', decidedAt: new Date(now).toISOString(), rejectionReason: null };
        if (db.wallet) db.wallet = { ...db.wallet, status: 'ACTIVE', tier: 'FULL' };
      }
      scheduleSave();
    } else if (elapsed > 5_000 && k.status === 'SUBMITTED') {
      db.kyc = { ...k, status: 'UNDER_REVIEW' };
    }
  }
}

route('POST', '/kyc/start', ({ db, req }) => {
  const body = parse(KycStartRequestSchema, req.body);
  if (db.user) db.user = { ...db.user, firstName: body.firstName, lastName: body.lastName };
  db.kycDocType = body.documentType;
  db.kyc = { status: 'IN_PROGRESS', submittedAt: null, decidedAt: null, rejectionReason: null, documentsReceived: [], caseId: `KYC-${nanoid().slice(0, 5).toUpperCase()}` };
  return ok(db.kyc);
});
route('GET', '/kyc/status', ({ db, now }) => {
  kycTick(db, now);
  return ok(db.kyc);
});
route('POST', '/kyc/documents', ({ db, req, now }) => {
  const body = parse(KycDocumentUploadSchema, req.body);
  const docs = Array.from(new Set([...db.kyc.documentsReceived, body.side]));
  const required = db.kycDocType === 'PASSPORT' ? ['FRONT', 'SELFIE'] : ['FRONT', 'BACK', 'SELFIE'];
  const complete = required.every((s) => docs.includes(s as 'FRONT'));
  db.kyc = { ...db.kyc, documentsReceived: docs, status: complete ? 'SUBMITTED' : 'IN_PROGRESS', submittedAt: complete ? new Date(now).toISOString() : null };
  return ok(db.kyc);
});

// ---------- Providers ----------

route('GET', '/providers', ({ db }) => ok(PROVIDERS.map((p) => ({ ...p, available: !(db.scenario === 'provider_unavailable' && p.id === 'mpesa-tz') }))));
route('GET', '/providers/{id}/capabilities', ({ params }) => {
  if (!PROVIDERS.some((p) => p.id === params[0])) throw new HttpError(404, 'NOT_FOUND');
  return ok(providerCapabilities(params[0] as string));
});
// Needs backend contract. Saved for the demo only; never changes what can be connected.
route('POST', '/provider-requests', ({ db, req, now }) => {
  const body = parse(ProviderRequestInputSchema, req.body);
  const r = { ...body, id: `pr-${nanoid()}`, status: 'RECEIVED' as const, createdAt: new Date(now).toISOString() };
  (db.providerRequests ??= []).push(r);
  return ok(r, 201);
});
route('GET', '/providers/{id}/connection-methods', ({ params }) => ok(CONNECTION_METHODS[params[0] as string] ?? []));

// ---------- Accounts ----------

route('GET', '/accounts', ({ db }) => ok(db.accounts));
route('GET', '/accounts/{id}', ({ db, params }) => ok(findAccount(db, params[0] as string)));
route('GET', '/accounts/{id}/balance', ({ db, params, now, req }) => {
  const account = findAccount(db, params[0] as string);
  return ok(balanceFor(db, account, now, req.query?.refresh === true || req.query?.refresh === 'true'));
});
route('GET', '/accounts/{id}/transactions', ({ db, params }) => {
  const account = findAccount(db, params[0] as string);
  if (!account.capabilities.includes('TRANSACTION_HISTORY')) throw new HttpError(403, 'CAPABILITY_MISSING');
  if (db.scenario === 'provider_unavailable' && account.providerId === 'mpesa-tz') throw new HttpError(503, 'PROVIDER_UNAVAILABLE');
  return ok({ items: db.accountTransactions[account.id] ?? [], nextCursor: null });
});
route('DELETE', '/accounts/{id}', ({ db, params }) => {
  const account = findAccount(db, params[0] as string);
  db.accounts = db.accounts.filter((a) => a.id !== account.id);
  delete db.balances[account.id];
  if (account.isDefault && db.accounts[0]) db.accounts[0].isDefault = true;
  return ok({});
});
route('PATCH', '/accounts/{id}', ({ db, params, req }) => {
  const account = findAccount(db, params[0] as string);
  const alias = (req.body as { alias?: string | null }).alias ?? null;
  account.alias = alias && alias.trim() ? alias.trim().slice(0, 30) : null;
  return ok(account);
});
route('POST', '/accounts/{id}/default', ({ db, params }) => {
  const account = findAccount(db, params[0] as string);
  db.accounts.forEach((a) => (a.isDefault = a.id === account.id));
  return ok(account);
});
route('GET', '/accounts/{id}/consent', ({ db, params }) => {
  const a = findAccount(db, params[0] as string);
  return ok({ accountId: a.id, permissions: a.permissions, grantedAt: a.connectedAt, expiresAt: a.consentExpiresAt });
});
route('PUT', '/accounts/{id}/consent', ({ db, params, req }) => {
  const a = findAccount(db, params[0] as string);
  const offered = new Set<Permission>((CONNECTION_METHODS[a.providerId] ?? []).flatMap((m) => m.permissions));
  const permissions = ((req.body as { permissions?: Permission[] }).permissions ?? []).filter((p) => offered.has(p));
  a.permissions = Array.from(new Set<Permission>(['VIEW_ACCOUNT_DETAILS', ...permissions]));
  if (a.accessLevel === 'TRANSACTION_ENABLED' && !a.permissions.includes('INITIATE_PAYMENTS')) a.accessLevel = 'VERIFIED';
  else if (a.accessLevel === 'VERIFIED' && a.permissions.includes('INITIATE_PAYMENTS') && a.currency === 'TZS') {
    const caps = PROVIDER_CAPABILITIES[a.providerId] ?? [];
    if (caps.some((c) => ['WALLET_TO_WALLET', 'WALLET_TO_BANK', 'BANK_TO_WALLET', 'BANK_TO_BANK'].includes(c))) a.accessLevel = 'TRANSACTION_ENABLED';
  }
  a.capabilities = effectiveCapabilities(a.providerId, a.accessLevel, a.permissions);
  return ok({ accountId: a.id, permissions: a.permissions, grantedAt: a.connectedAt, expiresAt: a.consentExpiresAt });
});

route('POST', '/accounts/connect', ({ db, req, now }) => {
  const body = parse(ConnectAccountRequestSchema, req.body);
  const provider = PROVIDERS.find((p) => p.id === body.providerId);
  if (!provider) throw new HttpError(404, 'NOT_FOUND');
  if (db.scenario === 'provider_unavailable' && provider.id === 'mpesa-tz') throw new HttpError(503, 'PROVIDER_UNAVAILABLE');
  const identifier = (body.fields.phone ?? body.fields.accountNumber ?? '').replace(/\s/g, '');
  if (identifier.length < 4) throw new HttpError(422, 'VALIDATION');
  if (!destinationExists(identifier)) throw new HttpError(404, 'INVALID_DESTINATION', 'Account not found at provider');
  const id = `acc-${nanoid()}`;
  const account: Account = {
    id,
    providerId: provider.id,
    alias: null,
    maskedIdentifier: `•••• ${identifier.slice(-4)}`,
    holderName: null,
    currency: 'TZS',
    accessLevel: 'CONNECTED',
    capabilities: [],
    permissions: body.permissions,
    consentExpiresAt: new Date(now + (CONNECTION_METHODS[provider.id]?.find((m) => m.id === body.connectionMethodId)?.consentValidityDays ?? 90) * 86_400_000).toISOString(),
    isDefault: db.accounts.length === 0,
    connectedAt: new Date(now).toISOString(),
  };
  db.accounts.push(account);
  db.accountTransactions[id] = seedAccountTransactions(id, 'TZS', now);
  const verificationId = `ver-${nanoid()}`;
  db.pendingVerifications[verificationId] = { accountId: id, expiresAt: new Date(now + 5 * 60_000).toISOString() };
  return ok({ account, verification: { verificationId, method: 'OTP', codeLength: 6, expiresAt: db.pendingVerifications[verificationId]?.expiresAt } }, 201);
});

route('POST', '/accounts/{id}/verification', ({ db, params, now }) => {
  const a = findAccount(db, params[0] as string);
  if (a.accessLevel !== 'CONNECTED') throw new HttpError(409, 'CONFLICT', 'Already verified');
  if (db.scenario === 'provider_unavailable' && a.providerId === 'mpesa-tz') throw new HttpError(503, 'PROVIDER_UNAVAILABLE');
  const verificationId = `ver-${nanoid()}`;
  const expiresAt = new Date(now + 5 * 60_000).toISOString();
  db.pendingVerifications[verificationId] = { accountId: a.id, expiresAt };
  return ok({ verificationId, method: 'OTP', codeLength: 6, expiresAt });
});

route('POST', '/accounts/{id}/verify', ({ db, req, params, now }) => {
  const body = parse(VerifyAccountRequestSchema, req.body);
  const pending = db.pendingVerifications[body.verificationId];
  if (!pending || pending.accountId !== params[0] || Date.parse(pending.expiresAt) < now) throw new HttpError(410, 'INVALID_OTP', 'Code expired');
  if (body.code !== MOCK_OTP) throw new HttpError(400, 'INVALID_OTP');
  delete db.pendingVerifications[body.verificationId];
  const a = findAccount(db, params[0] as string);
  const caps = PROVIDER_CAPABILITIES[a.providerId] ?? [];
  const canSend = caps.some((c) => ['WALLET_TO_WALLET', 'WALLET_TO_BANK', 'BANK_TO_WALLET', 'BANK_TO_BANK'].includes(c)) && a.permissions.includes('INITIATE_PAYMENTS');
  a.accessLevel = canSend ? 'TRANSACTION_ENABLED' : 'VERIFIED';
  a.holderName = db.user ? [db.user.firstName, db.user.lastName].filter(Boolean).join(' ') || null : null;
  a.capabilities = effectiveCapabilities(a.providerId, a.accessLevel, a.permissions);
  if (a.capabilities.includes('BALANCE_INQUIRY')) {
    db.balances[a.id] = { available: String(Math.round((50_000 + Math.random() * 400_000) / 100) * 100), asOf: new Date(now).toISOString() };
  }
  return ok(a);
});

// ---------- Transfers ----------

function quoteFingerprint(q: { sourceKind: string; sourceAccountId: string; destination: { providerId: string }; identifier: string; amount: string }) {
  return `${q.sourceKind}|${q.sourceAccountId}|${q.destination.providerId}|${q.identifier}|${q.amount}`;
}

route('POST', '/transfers/quote', ({ db, req, now }) => {
  const body = parse(QuoteRequestSchema, req.body);
  if (db.kyc.status !== 'APPROVED') throw new HttpError(403, 'KYC_REQUIRED');
  const built = buildQuote(db, body, now);
  const fp = quoteFingerprint(built);
  // In "quote_expired" a second quote for the same transfer costs more, to show the change on Review.
  const requote = Object.values(db.quotes).some((q) => q.fingerprint === fp);
  const bump = db.scenario === 'quote_expired' && requote ? 500 : 0;
  const id = `q-${nanoid()}`;
  const ttl = db.scenario === 'quote_expired' && !requote ? QUOTE_TTL_SHORT : QUOTE_TTL;
  const { identifier, original, ...rest } = built;
  const quote = {
    ...rest,
    fee: new Decimal(rest.fee).plus(bump).toFixed(0),
    feeLines: bump ? [...rest.feeLines, { code: 'PROVIDER_FEE' as const, amount: String(bump) }] : rest.feeLines,
    total: new Decimal(rest.total).plus(bump).toFixed(0),
    id,
    expiresAt: new Date(now + ttl).toISOString(),
    createdAt: new Date(now).toISOString(),
  };
  db.quotes[id] = { ...quote, fingerprint: fp, identifier, original };
  return ok(quote);
});

/** Wallet and card payments settle quickly unless a scenario says otherwise. */
function scriptForSource(db: MockDb, sourceKind: string) {
  const slow = ['timeout_then_success', 'timeout_then_failed', 'reversal', 'insufficient_funds', 'authorization_expired'];
  if (sourceKind === 'ACCOUNT' || slow.includes(db.scenario)) return scriptFor(db.scenario);
  return [
    { status: 'PROCESSING', atMs: 1_000, note: null },
    { status: 'SUCCESSFUL', atMs: 3_000, note: null },
  ];
}

function authorizationMethod(db: MockDb, sourceKind: string, sourceId: string): NonNullable<Transfer['authorization']>['method'] {
  if (sourceKind === 'WALLET') return 'IN_APP';
  if (sourceKind === 'CARD') return 'CARD_3DS';
  return providerCapabilities(sourceProviderOf(db, 'ACCOUNT', sourceId)).authorizationMethod;
}

route('POST', '/transfers', ({ db, req, now }) => {
  const key = req.headers?.['Idempotency-Key'];
  if (!key) throw new HttpError(400, 'VALIDATION', 'Idempotency-Key header is required');
  const existingId = db.idempotency[key];
  if (existingId) {
    // Same intent, same payment: return the original transfer.
    return ok(publicTransfer(findTransfer(db, existingId, now)), 200);
  }
  const body = parse(CreateTransferRequestSchema, req.body);
  const quote = db.quotes[body.quoteId];
  if (!quote) throw new HttpError(404, 'NOT_FOUND', 'Quote not found');
  if (Date.parse(quote.expiresAt) <= now) throw new HttpError(409, 'QUOTE_EXPIRED');
  const id = `tr-${nanoid()}`;
  const nowIso = new Date(now).toISOString();
  const t: MockTransfer = {
    id,
    status: 'AWAITING_AUTHORIZATION',
    quoteId: quote.id,
    idempotencyKey: key,
    sourceAccountId: quote.sourceAccountId,
    sourceKind: quote.sourceKind,
    sourceProviderId: sourceProviderOf(db, quote.sourceKind, quote.sourceAccountId),
    kind: quote.kind,
    direction: 'OUT',
    sender: null,
    destination: quote.destination,
    amount: quote.amount,
    fee: quote.fee,
    total: quote.total,
    currency: quote.currency,
    note: body.note ?? null,
    reference: `WL${id.slice(3, 11).toUpperCase()}`,
    providerReference: null,
    failureReason: null,
    failureCode: null,
    cancellable: true,
    disputable: false,
    authorization: { method: authorizationMethod(db, quote.sourceKind, quote.sourceAccountId), expiresAt: new Date(now + AUTH_TTL).toISOString() },
    timeline: [
      { status: 'CREATED', at: nowIso, note: null },
      { status: 'AWAITING_AUTHORIZATION', at: nowIso, note: null },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
    script: scriptForSource(db, quote.sourceKind),
    scriptAnchored: false,
  };
  db.transfers.unshift(t);
  db.idempotency[key] = id;
  rememberRecipient(db, quote, now);
  delete db.quotes[quote.id];
  if (db.scenario === 'timeout_then_success' || db.scenario === 'timeout_then_failed') {
    // The transfer was created, but the reply is "lost": the app must show Checking and retry
    // with the same Idempotency-Key, which returns this same transfer.
    scheduleSave();
    throw new ApiError('TIMEOUT');
  }
  return ok(publicTransfer(t), 201);
});

route('GET', '/transfers', ({ db, req, now }) => {
  db.transfers.forEach((t) => advanceAndNotify(db, t, now));
  const q = req.query ?? {};
  let items = db.transfers.slice();
  if (q.accountId) items = items.filter((t) => t.sourceAccountId === q.accountId || t.destination.accountId === q.accountId);
  if (q.status) {
    const set = new Set(String(q.status).split(','));
    items = items.filter((t) => set.has(t.status));
  }
  if (q.kind) {
    const kinds = new Set(String(q.kind).split(','));
    items = items.filter((t) => kinds.has(t.kind));
  }
  if (q.direction) items = items.filter((t) => t.direction === q.direction);
  if (q.sourceKind) items = items.filter((t) => t.direction === 'OUT' && t.sourceKind === q.sourceKind);
  if (q.rail) {
    const kindOfProvider = (id: string | undefined) => PROVIDERS.find((p) => p.id === id)?.kind;
    items = items.filter((t) => kindOfProvider(t.direction === 'IN' ? t.sender?.providerId : t.sourceProviderId) === q.rail || kindOfProvider(t.destination.providerId) === q.rail);
  }
  if (q.from) items = items.filter((t) => t.createdAt >= String(q.from));
  if (q.to) items = items.filter((t) => t.createdAt <= String(q.to));
  if (q.q) {
    const needle = String(q.q).toLowerCase();
    items = items.filter((t) => [t.reference, t.providerReference ?? '', t.destination.name ?? '', t.sender?.name ?? '', t.amount, t.note ?? ''].some((s) => s.toLowerCase().includes(needle)));
  }
  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const limit = Number(q.limit ?? 50);
  const start = q.cursor ? Number(q.cursor) : 0;
  const page = items.slice(start, start + limit);
  scheduleSave();
  return ok({ items: page.map(publicTransfer), nextCursor: start + limit < items.length ? String(start + limit) : null });
});

route('GET', '/transfers/{id}', ({ db, params, now }) => ok(publicTransfer(findTransfer(db, params[0] as string, now))));

route('POST', '/transfers/{id}/authorize', ({ db, params, now }) => {
  const t = findTransfer(db, params[0] as string, now);
  if (t.status !== 'AWAITING_AUTHORIZATION') return ok(publicTransfer(t));
  if (!t.scriptAnchored) anchor(t, now);
  t.cancellable = false;
  return ok(publicTransfer(t));
});

route('POST', '/transfers/{id}/cancel', ({ db, params, now }) => {
  const t = findTransfer(db, params[0] as string, now);
  if (!t.cancellable) throw new HttpError(409, 'NOT_CANCELLABLE');
  t.status = 'REJECTED';
  t.failureCode = 'CANCELLED';
  t.failureReason = 'You cancelled this transfer. No money left your account.';
  t.script = [];
  t.timeline.push({ status: 'REJECTED', at: new Date(now).toISOString(), note: 'Cancelled by you' });
  advance(t, now);
  return ok(publicTransfer(t));
});

route('POST', '/transfers/{id}/dispute', ({ db, params, req, now }) => {
  const t = findTransfer(db, params[0] as string, now);
  parse(DisputeRequestSchema, req.body);
  const d = { id: `d-${nanoid()}`, transferId: t.id, reference: `DSP-${nanoid().slice(0, 6).toUpperCase()}`, status: 'SUBMITTED' as const, createdAt: new Date(now).toISOString() };
  db.disputes.push(d);
  return ok(d, 201);
});

// ---------- Notifications (needs backend contract) ----------

route('GET', '/notifications', ({ db, now }) => {
  db.transfers.forEach((t) => advanceAndNotify(db, t, now));
  return ok(db.notifications.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});
route('POST', '/notifications/{id}/read', ({ db, params }) => {
  const n = db.notifications.find((x) => x.id === params[0]);
  if (n) n.read = true;
  return ok({});
});

// ---------- Dispatcher ----------

function sessionFrom(req: TransportRequest): string | null {
  const auth = req.headers?.Authorization ?? '';
  const m = /^Bearer mock-at\.([^.]+)\.(\d+)$/.exec(auth);
  return m ? (m[1] ?? null) : null;
}

// ---------- Wallet ----------

function requireWallet(db: MockDb) {
  if (!db.wallet) throw new HttpError(404, 'NOT_FOUND', 'Wallet not offered');
  return db.wallet;
}

route('GET', '/wallet', ({ db, now }) => {
  db.transfers.forEach((t) => advanceAndNotify(db, t, now));
  requireWallet(db);
  return ok(publicWallet(db, now));
});

route('GET', '/wallet/entries', ({ db, req, now }) => {
  db.transfers.forEach((t) => advanceAndNotify(db, t, now));
  const w = requireWallet(db);
  const currency = String(req.query?.currency ?? w.accounts[0]?.currency ?? '');
  const walletId = walletIdFor(db, currency);
  const items = db.walletEntries.filter((e) => e.walletId === walletId && e.status !== 'RELEASED').sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const start = req.query?.cursor ? Number(req.query.cursor) : 0;
  const page = items.slice(start, start + 30);
  return ok({ items: page, nextCursor: start + 30 < items.length ? String(start + 30) : null });
});

route('GET', '/wallet/limits', ({ db, now }) => {
  const w = requireWallet(db);
  const currency = w.accounts[0]?.currency ?? 'KES';
  return ok({ tier: w.tier, limits: walletLimits(db, currency, now), nextTier: w.tier === 'BASIC' ? 'FULL' : null });
});

route('POST', '/wallet/statements', ({ db, req, now }) => {
  const w = requireWallet(db);
  const body = parse(StatementRequestSchema, req.body);
  const acc = w.accounts.find((a) => a.currency === body.currency);
  if (!acc) throw new HttpError(404, 'NOT_FOUND');
  const posted = db.walletEntries.filter((e) => e.walletId === acc.walletId && e.status === 'POSTED');
  const sumUntil = (iso: string) => posted.filter((e) => e.createdAt < iso).reduce((s, e) => (e.direction === 'IN' ? s.plus(e.amount) : s.minus(e.amount)), new Decimal(acc.opening));
  const entries = posted.filter((e) => e.createdAt >= body.from && e.createdAt <= body.to).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const opening = sumUntil(body.from);
  const closing = entries.reduce((s, e) => (e.direction === 'IN' ? s.plus(e.amount) : s.minus(e.amount)), opening);
  return ok({
    id: `st-${nanoid()}`,
    issuer: w.issuer,
    holderName: [db.user?.firstName, db.user?.lastName].filter(Boolean).join(' ') || null,
    walletId: acc.walletId,
    currency: acc.currency,
    from: body.from,
    to: body.to,
    opening: opening.toFixed(0),
    closing: closing.toFixed(0),
    entries,
    generatedAt: new Date(now).toISOString(),
  });
});

// ---------- Recipients and receiving ----------

route('GET', '/recipients/lookup', ({ db, req }) => {
  const u = findUser(String(req.query?.handle ?? ''), db);
  if (!u) throw new HttpError(404, 'NOT_FOUND', 'No Welipa customer found');
  return ok({ welipaId: u.welipaId, name: u.name, maskedPhone: maskedPhoneOf(u.phone) });
});

route('GET', '/beneficiaries', ({ db }) =>
  ok(
    db.beneficiaries
      .slice()
      .sort((a, b) => Number(b.saved) - Number(a.saved) || b.timesUsed - a.timesUsed)
      .map(publicBeneficiary),
  ),
);

route('POST', '/beneficiaries', ({ db, req, now }) => {
  const body = parse(SaveBeneficiaryRequestSchema, req.body);
  if (body.destination.type !== 'RECIPIENT' && body.destination.type !== 'WELIPA_USER' && body.destination.type !== 'BENEFICIARY') throw new HttpError(422, 'VALIDATION');
  if (body.destination.type === 'BENEFICIARY') {
    const id = body.destination.beneficiaryId;
    const b = db.beneficiaries.find((x) => x.id === id);
    if (!b) throw new HttpError(404, 'NOT_FOUND');
    b.saved = true;
    if (body.name) b.name = body.name;
    return ok(publicBeneficiary(b), 201);
  }
  const r = resolveDestination(db, body.destination, false);
  rememberRecipient(db, { destination: r.dest, identifier: r.identifier, original: r.original }, now);
  const b = db.beneficiaries.find((x) => x.providerId === r.dest.providerId && x.identifier === r.identifier);
  if (!b) throw new HttpError(500, 'SERVER_ERROR');
  b.saved = true;
  b.timesUsed = Math.max(0, b.timesUsed - 1);
  if (body.name) b.name = body.name;
  return ok(publicBeneficiary(b), 201);
});

route('DELETE', '/beneficiaries/{id}', ({ db, params }) => {
  db.beneficiaries = db.beneficiaries.filter((b) => b.id !== params[0]);
  return ok({});
});

function ensureWelipaId(db: MockDb): string {
  if (!db.welipaId) db.welipaId = `WLP-${nanoid().slice(0, 4).toUpperCase()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
  return db.welipaId;
}

route('GET', '/me/receive', ({ db }) => {
  if (!db.user) throw new HttpError(404, 'NOT_FOUND');
  const welipaId = ensureWelipaId(db);
  const currency = db.wallet?.accounts[0]?.currency ?? (db.user.country === 'KE' ? 'KES' : 'TZS');
  return ok({ welipaId, name: [db.user.firstName, db.user.lastName].filter(Boolean).join(' ') || null, maskedPhone: maskedPhoneOf(db.user.phone), currency, qrPayload: personQr(welipaId) });
});

route('POST', '/payment-requests', ({ db, req, now }) => {
  const body = parse(PaymentRequestInputSchema, req.body);
  if (new Decimal(body.amount).lte(0)) throw new HttpError(422, 'VALIDATION');
  const welipaId = ensureWelipaId(db);
  const id = `pr-${nanoid()}`;
  const pr = {
    ...body,
    id,
    welipaId,
    qrPayload: personQr(welipaId, { amount: body.amount, currency: body.currency, requestId: id }),
    shareUrl: null,
    status: 'OPEN' as const,
    expiresAt: new Date(now + 7 * 86_400_000).toISOString(),
    createdAt: new Date(now).toISOString(),
  };
  db.paymentRequests.unshift(pr);
  return ok(pr, 201);
});

// ---------- QR and merchants ----------

route('POST', '/qr/resolve', ({ db, req, now }) => {
  const { payload } = parse(QrResolveRequestSchema, req.body);
  const qrId = `qr-${nanoid()}`;
  const w = parseWelipaQr(payload);
  if (w?.kind === 'PERSON') {
    const u = WELIPA_USERS.find((x) => x.welipaId === w.welipaId);
    if (!u || u.welipaId === db.welipaId) throw new HttpError(422, 'INVALID_DESTINATION', 'This code does not belong to a Welipa customer you can pay');
    const currency = w.currency ?? (u.country === 'KE' ? 'KES' : 'TZS');
    return ok({ type: 'PERSON', qrId, format: 'WELIPA', person: { welipaId: u.welipaId, name: u.name, maskedPhone: maskedPhoneOf(u.phone) }, amount: w.amount, currency, paymentRequestId: w.requestId, note: null });
  }
  let merchantId: string | null = null;
  let amount: string | null = null;
  let reference: string | null = null;
  let dynamic = false;
  let format: 'WELIPA' | 'KE_QR' | 'EMVCO' = 'WELIPA';
  if (w?.kind === 'MERCHANT') {
    merchantId = w.merchantId;
    amount = w.amount;
    reference = w.reference;
    dynamic = w.amount !== null;
  } else {
    const e = parseEmvQr(payload);
    if (!e.ok) throw new HttpError(422, 'VALIDATION', e.error === 'NOT_EMV' ? 'Not a payment code' : 'This code is damaged');
    const acct = e.qr.accounts.find((a) => a.guid === DEMO_QR_GUID) ?? e.qr.accounts[0];
    merchantId = MERCHANTS.find((m) => m.tillNumber === acct?.account)?.id ?? null;
    amount = e.qr.amount;
    reference = e.qr.reference;
    dynamic = e.qr.dynamic;
    format = e.qr.country === 'KE' ? 'KE_QR' : 'EMVCO';
  }
  const m = MERCHANTS.find((x) => x.id === merchantId);
  if (!m) throw new HttpError(422, 'INVALID_DESTINATION', 'We could not verify this merchant');
  const expiresAt = dynamic ? new Date(now + 15 * 60_000).toISOString() : null;
  db.qrs[qrId] = { merchantId: m.id, amount, currency: m.currency, reference, expiresAt };
  return ok({ type: 'MERCHANT', qrId, format, dynamic, merchant: { ...merchantSummary(m), city: m.city, country: m.country }, amount, currency: m.currency, reference, expiresAt });
});

route('GET', '/merchants/lookup', ({ req }) => {
  const till = String(req.query?.till ?? '').replace(/\s/g, '');
  const m = MERCHANTS.find((x) => x.tillNumber === till);
  if (!m) throw new HttpError(404, 'NOT_FOUND', 'No participating merchant with that number');
  return ok({ ...merchantSummary(m), city: m.city, country: m.country, currency: m.currency });
});

route('GET', '/merchants/{id}/payment-options', ({ db, params, req, now }) => {
  const m = findMerchant(params[0] as string);
  const amount = String(req.query?.amount ?? '0');
  const currency = String(req.query?.currency ?? m.currency);
  if (!/^\d+(\.\d+)?$/.test(amount)) throw new HttpError(422, 'VALIDATION');
  return ok({ merchantId: m.id, currency, options: paymentOptions(db, m, amount, currency, now) });
});

route('GET', '/insights/spending', ({ db, req, now }) => {
  db.transfers.forEach((t) => advanceAndNotify(db, t, now));
  const from = String(req.query?.from ?? new Date(now - 30 * 86_400_000).toISOString());
  const kinds = ['TRANSFER', 'MERCHANT_PAYMENT', 'WALLET_TOP_UP', 'WALLET_WITHDRAWAL'] as const;
  const out = new Map<string, { total: Decimal; count: number; byKind: Map<string, { total: Decimal; count: number }> }>();
  for (const t of db.transfers) {
    if (t.direction !== 'OUT' || t.status !== 'SUCCESSFUL' || t.createdAt < from) continue;
    const c = out.get(t.currency) ?? { total: new Decimal(0), count: 0, byKind: new Map() };
    c.total = c.total.plus(t.total);
    c.count += 1;
    const k = c.byKind.get(t.kind) ?? { total: new Decimal(0), count: 0 };
    k.total = k.total.plus(t.total);
    k.count += 1;
    c.byKind.set(t.kind, k);
    out.set(t.currency, c);
  }
  return ok({
    from,
    to: new Date(now).toISOString(),
    currencies: Array.from(out, ([currency, c]) => ({
      currency,
      total: c.total.toFixed(),
      count: c.count,
      byKind: kinds.filter((k) => c.byKind.has(k)).map((k) => ({ kind: k, total: (c.byKind.get(k) as { total: Decimal }).total.toFixed(), count: (c.byKind.get(k) as { count: number }).count })),
    })),
  });
});

route('POST', '/payment-options', ({ db, req }) => {
  const body = parse(SourceOptionsRequestSchema, req.body);
  return ok(sourceOptions(db, body.destination));
});

route('GET', '/wallet/payout-accounts', ({ db, req }) => {
  const currency = String(req.query?.currency ?? '');
  return ok({ currency, accountIds: payoutAccounts(db, currency) });
});

// ---------- Cards (simulated card processor) ----------

route('GET', '/cards', ({ db }) => ok(db.cards));

route('POST', '/cards/enrollments', ({ db, now }) => {
  const id = `ce-${nanoid()}`;
  const e = { id, status: 'PENDING' as const, hostedUrl: `welipa-demo-processor://enroll/${id}`, processor: 'Demo card processor', expiresAt: new Date(now + 15 * 60_000).toISOString(), card: null, failureReason: null };
  db.cardEnrollments.unshift(e);
  return ok(e, 201);
});

route('GET', '/cards/enrollments/{id}', ({ db, params, now }) => {
  const e = db.cardEnrollments.find((x) => x.id === params[0]);
  if (!e) throw new HttpError(404, 'NOT_FOUND');
  if (e.status === 'PENDING' && Date.parse(e.expiresAt) <= now) e.status = 'EXPIRED';
  return ok(e);
});

route('POST', '/cards/{id}/default', ({ db, params }) => {
  const card = db.cards.find((c) => c.id === params[0]);
  if (!card) throw new HttpError(404, 'NOT_FOUND');
  db.cards.forEach((c) => (c.isDefault = c.id === card.id));
  return ok(card);
});

route('DELETE', '/cards/{id}', ({ db, params }) => {
  const card = db.cards.find((c) => c.id === params[0]);
  if (!card) throw new HttpError(404, 'NOT_FOUND');
  db.cards = db.cards.filter((c) => c.id !== card.id);
  if (card.isDefault && db.cards[0]) db.cards[0].isDefault = true;
  return ok({});
});

route('GET', '/cards/preferences', ({ db }) => ok(db.cardPreferences));
route('PATCH', '/cards/preferences', ({ db, req }) => {
  const body = parse(CardPreferencesSchema.partial(), req.body);
  db.cardPreferences = { ...db.cardPreferences, ...body };
  return ok(db.cardPreferences);
});

function authenticate(db: MockDb, req: TransportRequest, now: number) {
  if (db.scenario === 'session_expired') throw new HttpError(401, 'SESSION_EXPIRED');
  const auth = req.headers?.Authorization ?? '';
  const m = /^Bearer mock-at\.([^.]+)\.(\d+)$/.exec(auth);
  if (!m || !db.sessions.includes(m[1] ?? '')) throw new HttpError(401, 'UNAUTHORIZED');
  if (Number(m[2]) < now) throw new HttpError(401, 'SESSION_EXPIRED');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createMockTransport(opts: MockOptions = {}): Transport {
  const [minL, maxL] = opts.latency ?? [300, 1500];
  const clock = opts.now ?? Date.now;
  return async (req) => {
    const db = await loadDb();
    if (maxL > 0) await sleep(minL + Math.random() * (maxL - minL));
    if (db.scenario === 'offline') throw new ApiError('OFFLINE');
    const now = clock();
    try {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = r.pattern.exec(req.path);
        if (!m) continue;
        if (r.auth) authenticate(db, req, now);
        const res = await r.handler({ db, now, req, params: m.slice(1).map(decodeURIComponent) });
        scheduleSave();
        return res;
      }
      throw new HttpError(404, 'NOT_FOUND', `No mock route for ${req.method} ${req.path}`);
    } catch (e) {
      if (e instanceof HttpError) {
        return { status: e.status, body: { error: { code: e.code, message: e.message, details: e.details } } };
      }
      throw e;
    }
  };
}
