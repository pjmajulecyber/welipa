import { Decimal } from 'decimal.js';

import type { Wallet, WalletBalance, WalletEntry } from '../schemas';
import type { MockDb, MockTransfer } from './db';

/**
 * Demo wallet ledger. In production this is the licensed issuer's ledger; the app only reads it.
 *
 *   available = opening + posted IN − posted OUT − pending OUT   (money on hold is not spendable)
 *   pending   = pending IN                                       (never shown as available)
 */
export function walletBalance(db: MockDb, currency: string, now: number): WalletBalance | null {
  const acc = db.wallet?.accounts.find((a) => a.currency === currency);
  if (!acc) return null;
  let available = new Decimal(acc.opening);
  let pending = new Decimal(0);
  for (const e of db.walletEntries) {
    if (e.walletId !== acc.walletId) continue;
    if (e.status === 'POSTED') available = e.direction === 'IN' ? available.plus(e.amount) : available.minus(e.amount);
    else if (e.status === 'PENDING') {
      if (e.direction === 'OUT') available = available.minus(e.amount);
      else pending = pending.plus(e.amount);
    }
  }
  const decimals = currency === 'USD' ? 2 : 0;
  return { walletId: acc.walletId, currency, available: available.toFixed(decimals), pending: pending.toFixed(decimals), asOf: new Date(now).toISOString() };
}

export function publicWallet(db: MockDb, now: number): Wallet | null {
  if (!db.wallet) return null;
  return {
    status: db.wallet.status,
    tier: db.wallet.tier,
    issuer: db.wallet.issuer,
    balances: db.wallet.accounts.map((a) => walletBalance(db, a.currency, now)).filter((b): b is WalletBalance => b !== null),
  };
}

export function walletIdFor(db: MockDb, currency: string): string | null {
  return db.wallet?.accounts.find((a) => a.currency === currency)?.walletId ?? null;
}

const FAILED = new Set(['REJECTED', 'FAILED', 'EXPIRED']);

function upsert(db: MockDb, entry: WalletEntry) {
  const i = db.walletEntries.findIndex((e) => e.id === entry.id);
  if (i >= 0) db.walletEntries[i] = { ...db.walletEntries[i], ...entry, createdAt: db.walletEntries[i]?.createdAt ?? entry.createdAt };
  else db.walletEntries.unshift(entry);
}

/**
 * Keeps the ledger in step with a transfer that touches the wallet. Entries appear once the customer
 * has authorised (or for seeded / received transfers), so an unapproved payment never holds money.
 */
export function syncLedger(db: MockDb, t: MockTransfer, describe: (t: MockTransfer) => string) {
  const touchesOut = t.sourceKind === 'WALLET';
  const touchesIn = t.destination.type === 'WALLET';
  if (!touchesOut && !touchesIn) return;
  if (t.status === 'AWAITING_AUTHORIZATION' || t.status === 'CREATED' || t.status === 'QUOTED' || t.status === 'VALIDATING') return;
  const walletId = walletIdFor(db, t.currency);
  if (!walletId) return;
  const status: WalletEntry['status'] = t.status === 'SUCCESSFUL' || t.status === 'REVERSAL_PENDING' || t.status === 'REVERSED' ? 'POSTED' : FAILED.has(t.status) ? 'RELEASED' : 'PENDING';
  const base = { walletId, currency: t.currency, transferId: t.id, createdAt: t.createdAt, description: describe(t) };
  if (touchesOut) upsert(db, { ...base, id: `we-${t.id}-out`, direction: 'OUT', amount: t.total, status, counterparty: t.destination.name });
  if (touchesIn) {
    upsert(db, { ...base, id: `we-${t.id}-in`, direction: 'IN', amount: t.amount, status, counterparty: t.sender?.name ?? null });
  }
  if (t.status === 'REVERSED' && touchesOut) {
    upsert(db, { ...base, id: `we-${t.id}-rev`, direction: 'IN', amount: t.total, status: 'POSTED', counterparty: t.destination.name, createdAt: t.updatedAt });
  }
}

/** Server-side ledger wording (the app shows its own translated labels where it can). */
export function describeTransfer(t: MockTransfer): string {
  switch (t.kind) {
    case 'WALLET_TOP_UP':
      return 'Added money';
    case 'WALLET_WITHDRAWAL':
      return 'Withdrawal';
    case 'MERCHANT_PAYMENT':
      return `Payment to ${t.destination.name ?? 'merchant'}`;
    case 'RECEIVED':
      return `Received from ${t.sender?.name ?? 'sender'}`;
    case 'REFUND':
      return `Refund from ${t.sender?.name ?? 'merchant'}`;
    default:
      return `Sent to ${t.destination.name ?? t.destination.maskedIdentifier}`;
  }
}
