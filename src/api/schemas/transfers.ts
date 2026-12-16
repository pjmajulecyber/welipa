import { z } from 'zod';

import { AmountSchema, CurrencySchema, IdSchema, IsoDateSchema } from './common';

/**
 * Known statuses. The schema accepts any string so that a status added on the server
 * never breaks the app: unknown values are shown as "Checking" (see features/transfers/status.ts).
 */
export const KNOWN_TRANSFER_STATUSES = [
  'CREATED',
  'VALIDATING',
  'QUOTED',
  'AWAITING_AUTHORIZATION',
  'PROCESSING',
  'PENDING_PROVIDER',
  'SUCCESSFUL',
  'REJECTED',
  'FAILED',
  'EXPIRED',
  'UNKNOWN',
  'RECONCILING',
  'MANUAL_REVIEW',
  'REVERSAL_PENDING',
  'REVERSED',
] as const;
export type KnownTransferStatus = (typeof KNOWN_TRANSFER_STATUSES)[number];
export const TransferStatusSchema = z.string().min(1);
export type TransferStatus = KnownTransferStatus | (string & {});

/** What pays: a linked account, the Welipa Wallet, or a tokenised card. Ids share one namespace. */
export const SourceKindSchema = z.enum(['ACCOUNT', 'WALLET', 'CARD']);
export type SourceKind = z.infer<typeof SourceKindSchema>;

/** What the payment is, for Activity filters and receipts. Unknown values fall back to TRANSFER in the app. */
export const PaymentKindSchema = z.enum(['TRANSFER', 'MERCHANT_PAYMENT', 'WALLET_TOP_UP', 'WALLET_WITHDRAWAL', 'RECEIVED', 'REFUND']);
export type PaymentKind = z.infer<typeof PaymentKindSchema>;

export const DestinationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('OWN_ACCOUNT'), accountId: IdSchema }),
  z.object({
    type: z.literal('RECIPIENT'),
    providerId: IdSchema,
    /** Phone (E.164) for wallets, account number for banks. Sent once; responses only echo it masked. */
    identifier: z.string().min(4),
  }),
  /** Another Welipa customer, by Welipa ID or phone. Paid into their Welipa Wallet. */
  z.object({ type: z.literal('WELIPA_USER'), handle: z.string().min(4) }),
  /** A saved or recent recipient. The server holds the full identifier; the app only has the id. */
  z.object({ type: z.literal('BENEFICIARY'), beneficiaryId: IdSchema }),
  /** A merchant resolved from a QR code or merchant search. `qrId` ties a dynamic QR's amount and reference. */
  z.object({ type: z.literal('MERCHANT'), merchantId: IdSchema, qrId: IdSchema.nullable() }),
  /** The customer's own Welipa Wallet (Add money). */
  z.object({ type: z.literal('WALLET'), currency: CurrencySchema }),
]);
export type Destination = z.infer<typeof DestinationSchema>;
export type DestinationType = Destination['type'];

export const MerchantSummarySchema = z.object({
  id: IdSchema,
  name: z.string(),
  category: z.string().nullable(),
  /** True when the backend has verified the merchant with its acquirer. */
  verified: z.boolean(),
  tillNumber: z.string().nullable(),
});
export type MerchantSummary = z.infer<typeof MerchantSummarySchema>;

export const ResolvedDestinationSchema = z.object({
  type: z.enum(['OWN_ACCOUNT', 'RECIPIENT', 'WELIPA_USER', 'MERCHANT', 'WALLET']),
  accountId: IdSchema.nullable(),
  providerId: IdSchema,
  maskedIdentifier: z.string(),
  /** Name returned by the destination provider. Null if it could not be looked up. */
  name: z.string().nullable(),
  nameConfirmed: z.boolean(),
  merchant: MerchantSummarySchema.nullable().default(null),
  /** Merchant or biller reference carried from a dynamic QR. */
  paymentReference: z.string().nullable().default(null),
});
export type ResolvedDestination = z.infer<typeof ResolvedDestinationSchema>;

export const FeeLineSchema = z.object({
  /** i18n key suffix: fees.<code>. */
  code: z.enum(['PROVIDER_FEE', 'WELIPA_FEE', 'NETWORK_FEE', 'CARD_FEE']),
  amount: AmountSchema,
});
export type FeeLine = z.infer<typeof FeeLineSchema>;

export const QuoteRequestSchema = z.object({
  /** Id of the account, wallet or card that pays (see sourceKind). */
  sourceAccountId: IdSchema,
  sourceKind: SourceKindSchema.default('ACCOUNT'),
  destination: DestinationSchema,
  amount: AmountSchema,
  currency: CurrencySchema,
});
/** Input type: `sourceKind` defaults to ACCOUNT, so existing callers need not send it. */
export type QuoteRequest = z.input<typeof QuoteRequestSchema>;

export const QuoteSchema = z.object({
  id: IdSchema,
  sourceAccountId: IdSchema,
  sourceKind: SourceKindSchema.default('ACCOUNT'),
  kind: PaymentKindSchema.default('TRANSFER'),
  destination: ResolvedDestinationSchema,
  amount: AmountSchema,
  fee: AmountSchema,
  /** How `fee` is made up. Empty when the server doesn't break it down. */
  feeLines: z.array(FeeLineSchema).default([]),
  total: AmountSchema,
  currency: CurrencySchema,
  /** Human-readable route, e.g. "M-Pesa → CRDB Bank". */
  route: z.string(),
  expiresAt: IsoDateSchema,
  createdAt: IsoDateSchema,
});
export type Quote = z.infer<typeof QuoteSchema>;

export const CreateTransferRequestSchema = z.object({
  quoteId: IdSchema,
  note: z.string().max(140).optional(),
});
export type CreateTransferRequest = z.infer<typeof CreateTransferRequestSchema>;

export const TimelineEventSchema = z.object({
  status: TransferStatusSchema,
  at: IsoDateSchema,
  /** Optional plain-language detail from the server. */
  note: z.string().nullable(),
});
export type TimelineEvent = z.infer<typeof TimelineEventSchema>;

export const TransferSchema = z.object({
  id: IdSchema,
  status: TransferStatusSchema,
  quoteId: IdSchema,
  idempotencyKey: z.string().nullable(),
  sourceAccountId: IdSchema,
  sourceKind: SourceKindSchema.default('ACCOUNT'),
  /** Provider of the paying account; "welipa-wallet" or "card" for those sources. */
  sourceProviderId: IdSchema,
  kind: PaymentKindSchema.default('TRANSFER'),
  /** IN for money received. Received items have `sender` and a WALLET or OWN_ACCOUNT destination. */
  direction: z.enum(['OUT', 'IN']).default('OUT'),
  sender: z.object({ name: z.string().nullable(), maskedIdentifier: z.string(), providerId: IdSchema }).nullable().default(null),
  destination: ResolvedDestinationSchema,
  amount: AmountSchema,
  fee: AmountSchema,
  total: AmountSchema,
  currency: CurrencySchema,
  note: z.string().nullable(),
  reference: z.string(),
  providerReference: z.string().nullable(),
  failureReason: z.string().nullable(),
  failureCode: z.string().nullable(),
  cancellable: z.boolean(),
  disputable: z.boolean(),
  authorization: z
    .object({
      /** IN_APP: confirmed in Welipa with the passcode or biometrics (wallet). CARD_3DS: the card issuer's check. */
      method: z.enum(['USSD_PUSH', 'APP_PROMPT', 'BANK_OTP', 'IN_APP', 'CARD_3DS', 'NONE']),
      expiresAt: IsoDateSchema,
    })
    .nullable(),
  timeline: z.array(TimelineEventSchema),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});
export type Transfer = z.infer<typeof TransferSchema>;

export const DisputeRequestSchema = z.object({
  reason: z.enum(['NOT_RECEIVED', 'WRONG_AMOUNT', 'WRONG_RECIPIENT', 'NOT_AUTHORISED', 'OTHER']),
  description: z.string().min(10).max(1000),
});
export type DisputeRequest = z.infer<typeof DisputeRequestSchema>;

export const DisputeSchema = z.object({
  id: IdSchema,
  transferId: IdSchema,
  reference: z.string(),
  status: z.enum(['SUBMITTED', 'IN_REVIEW', 'RESOLVED']),
  createdAt: IsoDateSchema,
});
export type Dispute = z.infer<typeof DisputeSchema>;

export const TransferFilterSchema = z
  .object({
    accountId: IdSchema,
    status: z.string(),
    from: IsoDateSchema,
    to: IsoDateSchema,
    q: z.string(),
    /** Comma-separated PaymentKind values. */
    kind: z.string(),
    direction: z.enum(['IN', 'OUT']),
    /** Paid with: ACCOUNT, WALLET or CARD. */
    sourceKind: SourceKindSchema,
    /** Involves a mobile money or bank provider on either side. */
    rail: z.enum(['MOBILE_MONEY', 'BANK']),
    cursor: z.string(),
    limit: z.number().int(),
  })
  .partial();
export type TransferFilter = z.infer<typeof TransferFilterSchema>;
