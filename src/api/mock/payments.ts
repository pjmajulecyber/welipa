import { Decimal } from 'decimal.js';

import { maskPhone } from '@/lib/mask';

import type { Account, Card, Destination, FeeLine, PaymentKind, PaymentOption, Quote, QuoteRequest, ResolvedDestination, SourceKind } from '../schemas';
import type { MockBeneficiary, MockDb } from './db';
import { CORRIDORS, corridorFee, currencyOf, destinationExists, lookupName, MERCHANTS, PROVIDERS, providerCapabilities, WALLET_FUNDING, WALLET_PAYOUT, WELIPA_USERS, type FixtureMerchant, type FixtureUser } from './fixtures';
import { HttpError } from './http';
import { walletBalance } from './wallet';

const SEND_CAPS = ['WALLET_TO_WALLET', 'WALLET_TO_BANK', 'BANK_TO_WALLET', 'BANK_TO_BANK'];

export type Source =
  | { kind: 'ACCOUNT'; id: string; account: Account; currency: string; name: string }
  | { kind: 'WALLET'; id: string; currency: string; name: string }
  | { kind: 'CARD'; id: string; card: Card; currency: string; name: string };

const providerName = (id: string) => PROVIDERS.find((p) => p.id === id)?.name ?? id;

export function findUser(handle: string, db: MockDb): FixtureUser | null {
  const h = handle.trim().toUpperCase();
  const u = WELIPA_USERS.find((x) => x.welipaId === h || x.phone === handle.trim());
  if (!u) return null;
  if (db.welipaId && u.welipaId === db.welipaId) return null;
  return u;
}

export function findMerchant(id: string): FixtureMerchant {
  const m = MERCHANTS.find((x) => x.id === id);
  if (!m) throw new HttpError(404, 'INVALID_DESTINATION', 'Unknown merchant');
  return m;
}

export const merchantSummary = (m: FixtureMerchant) => ({ id: m.id, name: m.name, category: m.category, verified: true, tillNumber: m.tillNumber });

export function resolveSource(db: MockDb, kind: SourceKind, id: string): Source {
  if (kind === 'WALLET') {
    const acc = db.wallet?.accounts.find((a) => a.walletId === id);
    if (!acc || !db.wallet) throw new HttpError(404, 'NOT_FOUND', 'Wallet not found');
    if (db.wallet.status !== 'ACTIVE') throw new HttpError(403, 'KYC_REQUIRED', 'Verify your identity to use the wallet');
    return { kind, id, currency: acc.currency, name: 'Welipa Wallet' };
  }
  if (kind === 'CARD') {
    const card = db.cards.find((c) => c.id === id);
    if (!card) throw new HttpError(404, 'NOT_FOUND', 'Card not found');
    if (card.status !== 'ACTIVE') throw new HttpError(422, 'CAPABILITY_MISSING', 'This card cannot be used');
    return { kind, id, card, currency: card.currency, name: `${card.brand === 'VISA' ? 'Visa' : 'Mastercard'} •••• ${card.last4}` };
  }
  const account = db.accounts.find((a) => a.id === id);
  if (!account) throw new HttpError(404, 'NOT_FOUND');
  return { kind: 'ACCOUNT', id, account, currency: account.currency, name: providerName(account.providerId) };
}

/** Turns a saved / recent recipient back into the destination it stands for. */
function expandBeneficiary(db: MockDb, b: MockBeneficiary): Destination {
  return b.kind === 'WELIPA_USER' ? { type: 'WELIPA_USER', handle: b.identifier } : { type: 'RECIPIENT', providerId: b.providerId, identifier: b.identifier };
}

type Resolved = { dest: ResolvedDestination; currency: string; merchant: FixtureMerchant | null; fixedAmount: string | null; identifier: string; original: Destination };

export function resolveDestination(db: MockDb, input: Destination, scenarioInvalid: boolean): Resolved {
  let d = input;
  if (d.type === 'BENEFICIARY') {
    const b = db.beneficiaries.find((x) => x.id === (input as { beneficiaryId: string }).beneficiaryId);
    if (!b) throw new HttpError(404, 'NOT_FOUND', 'Recipient not found');
    d = expandBeneficiary(db, b);
  }
  const none = { merchant: null, paymentReference: null };
  switch (d.type) {
    case 'OWN_ACCOUNT': {
      const a = db.accounts.find((x) => x.id === d.accountId);
      if (!a) throw new HttpError(404, 'NOT_FOUND');
      return { dest: { type: 'OWN_ACCOUNT', accountId: a.id, providerId: a.providerId, maskedIdentifier: a.maskedIdentifier, name: a.holderName ?? null, nameConfirmed: a.holderName !== null, ...none }, currency: a.currency, merchant: null, fixedAmount: null, identifier: a.maskedIdentifier, original: d };
    }
    case 'RECIPIENT': {
      if (scenarioInvalid || !destinationExists(d.identifier)) throw new HttpError(422, 'INVALID_DESTINATION', 'The destination account was not found');
      const name = lookupName(d.identifier);
      return { dest: { type: 'RECIPIENT', accountId: null, providerId: d.providerId, maskedIdentifier: `•••• ${d.identifier.slice(-4)}`, name, nameConfirmed: name !== null, ...none }, currency: currencyOf(d.providerId), merchant: null, fixedAmount: null, identifier: d.identifier, original: d };
    }
    case 'WELIPA_USER': {
      const u = findUser(d.handle, db);
      if (!u) throw new HttpError(422, 'INVALID_DESTINATION', 'No Welipa customer with that ID or number');
      return { dest: { type: 'WELIPA_USER', accountId: null, providerId: 'welipa', maskedIdentifier: u.welipaId, name: u.name, nameConfirmed: true, ...none }, currency: u.country === 'KE' ? 'KES' : 'TZS', merchant: null, fixedAmount: null, identifier: u.welipaId, original: d };
    }
    case 'MERCHANT': {
      const m = findMerchant(d.merchantId);
      const qr = d.qrId ? db.qrs[d.qrId] : undefined;
      if (d.qrId && (!qr || qr.merchantId !== m.id)) throw new HttpError(422, 'INVALID_DESTINATION', 'Scan the code again');
      return {
        dest: { type: 'MERCHANT', accountId: null, providerId: 'welipa-merchant', maskedIdentifier: `Till ${m.tillNumber}`, name: m.name, nameConfirmed: true, merchant: merchantSummary(m), paymentReference: qr?.reference ?? null },
        currency: m.currency,
        merchant: m,
        fixedAmount: qr?.amount ?? null,
        identifier: m.tillNumber,
        original: d,
      };
    }
    case 'WALLET': {
      const acc = db.wallet?.accounts.find((a) => a.currency === d.currency);
      if (!acc) throw new HttpError(404, 'NOT_FOUND', 'No wallet in this currency');
      const name = [db.user?.firstName, db.user?.lastName].filter(Boolean).join(' ') || null;
      return { dest: { type: 'WALLET', accountId: null, providerId: 'welipa-wallet', maskedIdentifier: 'Welipa Wallet', name, nameConfirmed: true, ...none }, currency: acc.currency, merchant: null, fixedAmount: null, identifier: acc.walletId, original: d };
    }
    default:
      throw new HttpError(422, 'VALIDATION');
  }
}

/** Is this source allowed to pay this destination? Throws with the reason the app maps to a message. */
export function checkRoute(db: MockDb, src: Source, r: Resolved) {
  const t = r.dest.type;
  if (src.kind === 'ACCOUNT') {
    if (!src.account.capabilities.some((c) => SEND_CAPS.includes(c))) throw new HttpError(403, 'CAPABILITY_MISSING');
    const pid = src.account.providerId;
    if (t === 'RECIPIENT' || t === 'OWN_ACCOUNT') {
      if (!(CORRIDORS[pid] ?? []).includes(r.dest.providerId)) throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
    } else if (t === 'WALLET' || t === 'WELIPA_USER') {
      if (!WALLET_FUNDING.has(pid)) throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
    } else if (t === 'MERCHANT') {
      if (!r.merchant?.accepts.providers.includes(pid)) throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
    }
  } else if (src.kind === 'WALLET') {
    if (t === 'WALLET') throw new HttpError(422, 'VALIDATION', 'Already in the wallet');
    if ((t === 'RECIPIENT' || t === 'OWN_ACCOUNT') && !WALLET_PAYOUT.has(r.dest.providerId)) throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
    if (t === 'MERCHANT' && !r.merchant?.accepts.wallet) throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
  } else {
    if (t === 'MERCHANT') {
      if (!r.merchant?.accepts.cardBrands.includes(src.card.brand)) throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
    } else if (t !== 'WALLET') throw new HttpError(422, 'CORRIDOR_UNAVAILABLE');
  }
  if (src.kind === 'ACCOUNT' && t === 'OWN_ACCOUNT' && src.id === r.dest.accountId) throw new HttpError(422, 'VALIDATION', 'Same account');
  void db;
}

function kindOf(src: Source, t: ResolvedDestination['type']): PaymentKind {
  if (t === 'WALLET') return 'WALLET_TOP_UP';
  if (t === 'MERCHANT') return 'MERCHANT_PAYMENT';
  if (src.kind === 'WALLET' && t === 'OWN_ACCOUNT') return 'WALLET_WITHDRAWAL';
  return 'TRANSFER';
}

function fees(src: Source, t: ResolvedDestination['type'], amount: Decimal, currency: string): FeeLine[] {
  if (src.kind === 'ACCOUNT') {
    if (t === 'MERCHANT') return [];
    return [{ code: 'PROVIDER_FEE', amount: String(corridorFee(amount.toNumber(), currency)) }];
  }
  if (src.kind === 'WALLET') {
    if (t === 'RECIPIENT' || t === 'OWN_ACCOUNT') return [{ code: 'WELIPA_FEE', amount: currency === 'KES' ? '25' : '500' }];
    return [];
  }
  if (t === 'WALLET') return [{ code: 'CARD_FEE', amount: amount.mul(0.015).toDecimalPlaces(0, Decimal.ROUND_UP).toFixed(0) }];
  return [];
}

export function walletLimits(db: MockDb, currency: string, now: number) {
  const full = db.wallet?.tier === 'FULL';
  const k = currency === 'KES';
  const max = { TRANSACTION: full ? (k ? '150000' : '3000000') : k ? '20000' : '500000', DAILY: full ? (k ? '300000' : '5000000') : k ? '50000' : '1000000', MONTHLY: full ? (k ? '1000000' : '20000000') : k ? '100000' : '2000000', BALANCE: full ? (k ? '500000' : '10000000') : k ? '50000' : '1000000' };
  const walletId = db.wallet?.accounts.find((a) => a.currency === currency)?.walletId;
  const outSince = (ms: number) =>
    db.walletEntries
      .filter((e) => e.walletId === walletId && e.direction === 'OUT' && e.status !== 'RELEASED' && Date.parse(e.createdAt) >= ms)
      .reduce((s, e) => s.plus(e.amount), new Decimal(0))
      .toFixed(0);
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  const month = new Date(day);
  month.setDate(1);
  const bal = walletBalance(db, currency, now);
  return [
    { period: 'TRANSACTION' as const, currency, max: max.TRANSACTION, used: null },
    { period: 'DAILY' as const, currency, max: max.DAILY, used: outSince(day.getTime()) },
    { period: 'MONTHLY' as const, currency, max: max.MONTHLY, used: outSince(month.getTime()) },
    { period: 'BALANCE' as const, currency, max: max.BALANCE, used: bal ? new Decimal(bal.available).plus(bal.pending).toFixed(0) : '0' },
  ];
}

export type BuiltQuote = Omit<Quote, 'id' | 'expiresAt' | 'createdAt'> & { identifier: string; original: Destination };

/** Validates a payment intent and prices it. Shared by every source and destination. */
export function buildQuote(db: MockDb, body: QuoteRequest & { sourceKind: SourceKind }, now: number): BuiltQuote {
  const src = resolveSource(db, body.sourceKind, body.sourceAccountId);
  const r = resolveDestination(db, body.destination, db.scenario === 'invalid_destination' && body.destination.type === 'RECIPIENT');
  checkRoute(db, src, r);
  if (db.scenario === 'provider_unavailable' && src.kind === 'ACCOUNT') throw new HttpError(503, 'PROVIDER_UNAVAILABLE', 'The provider is not responding');
  if (body.currency !== src.currency || body.currency !== r.currency) throw new HttpError(422, 'VALIDATION', 'Currency mismatch');
  const amount = new Decimal(body.amount);
  if (amount.lte(0)) throw new HttpError(422, 'VALIDATION', 'Amount must be positive');
  if (r.fixedAmount !== null && !amount.eq(r.fixedAmount)) throw new HttpError(422, 'VALIDATION', 'This code is for a fixed amount');
  if (src.kind === 'ACCOUNT') {
    const limits = providerCapabilities(src.account.providerId).limits[0];
    if (limits && (amount.lt(limits.min) || amount.gt(limits.max))) throw new HttpError(422, 'LIMIT_EXCEEDED', undefined, { min: limits.min, max: limits.max });
  }
  const feeLines = fees(src, r.dest.type, amount, body.currency);
  const fee = feeLines.reduce((s, f) => s.plus(f.amount), new Decimal(0));
  const total = amount.plus(fee);
  if (src.kind === 'WALLET' || r.dest.type === 'WALLET') {
    const lim = walletLimits(db, body.currency, now);
    const per = lim.find((l) => l.period === 'TRANSACTION');
    const daily = lim.find((l) => l.period === 'DAILY');
    if (per && amount.gt(per.max)) throw new HttpError(422, 'LIMIT_EXCEEDED', undefined, { min: '1', max: per.max });
    if (src.kind === 'WALLET' && daily && total.plus(daily.used ?? '0').gt(daily.max)) throw new HttpError(422, 'LIMIT_EXCEEDED', undefined, { min: '1', max: daily.max });
  }
  if (src.kind === 'WALLET') {
    const bal = walletBalance(db, body.currency, now);
    if (!bal || total.gt(bal.available)) throw new HttpError(422, 'INSUFFICIENT_FUNDS', 'Not enough available money in your Welipa Wallet');
  }
  const destName = r.dest.type === 'WALLET' ? 'Welipa Wallet' : r.dest.type === 'MERCHANT' || r.dest.type === 'WELIPA_USER' ? (r.dest.name ?? '') : providerName(r.dest.providerId);
  return {
    sourceAccountId: src.id,
    sourceKind: src.kind,
    kind: kindOf(src, r.dest.type),
    destination: r.dest,
    amount: amount.toFixed(0),
    fee: fee.toFixed(0),
    feeLines,
    total: total.toFixed(0),
    currency: body.currency,
    route: `${src.name} → ${destName}`,
    identifier: r.identifier,
    original: r.original,
  };
}

export function sourceProviderOf(db: MockDb, kind: SourceKind, id: string): string {
  if (kind === 'WALLET') return 'welipa-wallet';
  if (kind === 'CARD') return 'card';
  return db.accounts.find((a) => a.id === id)?.providerId ?? 'unknown';
}

/** Payment options for a merchant: only sources that would pass `buildQuote` for this amount. */
export function paymentOptions(db: MockDb, merchant: FixtureMerchant, amount: string, currency: string, now: number): PaymentOption[] {
  const out: PaymentOption[] = [];
  const dest: Destination = { type: 'MERCHANT', merchantId: merchant.id, qrId: null };
  const tryOne = (sourceKind: SourceKind, sourceId: string) => {
    try {
      const q = buildQuote(db, { sourceKind, sourceAccountId: sourceId, destination: dest, amount, currency }, now);
      out.push({ sourceKind, sourceId, feeHint: q.fee });
    } catch {
      // not eligible: not shown
    }
  };
  for (const w of db.wallet?.accounts ?? []) tryOne('WALLET', w.walletId);
  for (const a of db.accounts) tryOne('ACCOUNT', a.id);
  for (const c of db.cards) tryOne('CARD', c.id);
  return out;
}

/** Every source that may pay this destination, ignoring amount (balance and limits are checked at quote). */
export function sourceOptions(db: MockDb, destination: Destination): { currency: string; options: PaymentOption[] } {
  const r = resolveDestination(db, destination, false);
  const out: PaymentOption[] = [];
  const tryOne = (sourceKind: SourceKind, sourceId: string) => {
    try {
      const src = resolveSource(db, sourceKind, sourceId);
      if (src.currency !== r.currency) return;
      checkRoute(db, src, r);
      out.push({ sourceKind, sourceId, feeHint: null });
    } catch {
      // not eligible: not shown
    }
  };
  for (const w of db.wallet?.accounts ?? []) tryOne('WALLET', w.walletId);
  for (const a of db.accounts) tryOne('ACCOUNT', a.id);
  for (const c of db.cards) tryOne('CARD', c.id);
  return { currency: r.currency, options: out };
}

/** Own accounts the wallet can pay out to in this currency. */
export function payoutAccounts(db: MockDb, currency: string): string[] {
  return db.accounts.filter((a) => a.currency === currency && a.accessLevel !== 'CONNECTED' && WALLET_PAYOUT.has(a.providerId)).map((a) => a.id);
}

/** Remembers who the customer paid, so Send can offer them again. */
export function rememberRecipient(db: MockDb, q: BuiltQuote | { destination: ResolvedDestination; identifier: string; original: Destination }, now: number) {
  const d = q.destination;
  if (d.type !== 'RECIPIENT' && d.type !== 'WELIPA_USER') return;
  const kind = d.type === 'WELIPA_USER' ? 'WELIPA_USER' : PROVIDERS.find((p) => p.id === d.providerId)?.kind === 'BANK' ? 'BANK' : 'MOBILE_MONEY';
  const existing = db.beneficiaries.find((b) => b.providerId === d.providerId && b.identifier === q.identifier);
  if (existing) {
    existing.timesUsed += 1;
    existing.lastUsedAt = new Date(now).toISOString();
    existing.name = existing.name ?? d.name;
    return;
  }
  db.beneficiaries.push({ id: `ben-${Math.random().toString(36).slice(2, 10)}`, kind, name: d.name, providerId: d.providerId, maskedIdentifier: d.maskedIdentifier, identifier: q.identifier, saved: false, timesUsed: 1, lastUsedAt: new Date(now).toISOString() });
}

export const publicBeneficiary = ({ identifier: _identifier, ...b }: MockBeneficiary) => b;

export function maskedPhoneOf(phone: string): string {
  return maskPhone(phone);
}
