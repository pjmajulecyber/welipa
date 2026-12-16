import { z } from 'zod';

import { AmountSchema, CurrencySchema, IdSchema, IsoDateSchema } from './common';

/**
 * Welipa Wallet. Every figure is the backend's: the wallet is held with a licensed e-money issuer
 * named in `issuer`, and the app never calculates a wallet balance itself. `pending` is money not yet
 * confirmed (e.g. a top-up the provider hasn't settled): it is never shown as available.
 */
export const WalletBalanceSchema = z.object({
  walletId: IdSchema,
  currency: CurrencySchema,
  available: AmountSchema,
  pending: AmountSchema,
  asOf: IsoDateSchema,
});
export type WalletBalance = z.infer<typeof WalletBalanceSchema>;

export const WalletSchema = z.object({
  status: z.enum(['ACTIVE', 'RESTRICTED', 'VERIFICATION_REQUIRED']),
  /** Limits tier, set by identity verification. */
  tier: z.enum(['BASIC', 'FULL']),
  /** Licensed institution that holds the funds. Shown on the wallet screen and statements. */
  issuer: z.string(),
  /** One balance per currency. Currencies are never added together. */
  balances: z.array(WalletBalanceSchema),
});
export type Wallet = z.infer<typeof WalletSchema>;

export const WalletEntrySchema = z.object({
  id: IdSchema,
  walletId: IdSchema,
  direction: z.enum(['IN', 'OUT']),
  amount: AmountSchema,
  currency: CurrencySchema,
  /** PENDING: not final (excluded from available if IN, held if OUT). RELEASED: a hold that was undone. */
  status: z.enum(['PENDING', 'POSTED', 'RELEASED']),
  description: z.string(),
  counterparty: z.string().nullable(),
  transferId: IdSchema.nullable(),
  createdAt: IsoDateSchema,
});
export type WalletEntry = z.infer<typeof WalletEntrySchema>;

export const LimitSchema = z.object({
  period: z.enum(['TRANSACTION', 'DAILY', 'MONTHLY', 'BALANCE']),
  currency: CurrencySchema,
  max: AmountSchema,
  /** How much of the limit is used in the current period. Null for per-transaction limits. */
  used: AmountSchema.nullable(),
});
export type Limit = z.infer<typeof LimitSchema>;

export const WalletLimitsSchema = z.object({
  tier: z.enum(['BASIC', 'FULL']),
  limits: z.array(LimitSchema),
  /** What verifying further would unlock, if anything. */
  nextTier: z.enum(['FULL']).nullable(),
});
export type WalletLimits = z.infer<typeof WalletLimitsSchema>;

export const StatementRequestSchema = z.object({ currency: CurrencySchema, from: IsoDateSchema, to: IsoDateSchema });
export type StatementRequest = z.infer<typeof StatementRequestSchema>;

export const WalletStatementSchema = z.object({
  id: IdSchema,
  issuer: z.string(),
  holderName: z.string().nullable(),
  walletId: IdSchema,
  currency: CurrencySchema,
  from: IsoDateSchema,
  to: IsoDateSchema,
  opening: AmountSchema,
  closing: AmountSchema,
  /** Posted entries only: statements never include pending money. */
  entries: z.array(WalletEntrySchema),
  generatedAt: IsoDateSchema,
});
export type WalletStatement = z.infer<typeof WalletStatementSchema>;
