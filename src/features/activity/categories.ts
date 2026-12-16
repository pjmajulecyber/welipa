import type { TransferFilter } from '@/api/schemas';

/**
 * Activity categories, each a server-side filter so paging stays correct. Status grouping lives in
 * transfers/status.ts; these only say what kind of payment it was.
 */
export const CATEGORIES = ['all', 'sent', 'received', 'merchant', 'mobileMoney', 'bank', 'card', 'walletFunding', 'withdrawals', 'refunds'] as const;
export type ActivityCategory = (typeof CATEGORIES)[number];

export const CATEGORY_FILTER: Record<ActivityCategory, TransferFilter> = {
  all: {},
  sent: { direction: 'OUT', kind: 'TRANSFER' },
  received: { direction: 'IN', kind: 'RECEIVED' },
  merchant: { kind: 'MERCHANT_PAYMENT' },
  mobileMoney: { rail: 'MOBILE_MONEY' },
  bank: { rail: 'BANK' },
  card: { sourceKind: 'CARD' },
  walletFunding: { kind: 'WALLET_TOP_UP' },
  withdrawals: { kind: 'WALLET_WITHDRAWAL' },
  refunds: { kind: 'REFUND' },
};

export const PERIODS = ['any', 'week', 'month', 'quarter'] as const;
export type ActivityPeriod = (typeof PERIODS)[number];

/** Start of the period, or null for any time. Local time. */
export function periodStart(p: ActivityPeriod, now: Date): Date | null {
  if (p === 'any') return null;
  if (p === 'week') return new Date(now.getTime() - 7 * 86_400_000);
  if (p === 'month') return new Date(now.getFullYear(), now.getMonth(), 1);
  return new Date(now.getFullYear(), now.getMonth() - 2, 1);
}
