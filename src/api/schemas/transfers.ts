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

export const DestinationSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('OWN_ACCOUNT'), accountId: IdSchema }),
  z.object({
    type: z.literal('RECIPIENT'),
    providerId: IdSchema,
    /** Phone (E.164) for wallets, account number for banks. Sent once; responses only echo it masked. */
    identifier: z.string().min(4),
  }),
]);
export type Destination = z.infer<typeof DestinationSchema>;

export const ResolvedDestinationSchema = z.object({
  type: z.enum(['OWN_ACCOUNT', 'RECIPIENT']),
  accountId: IdSchema.nullable(),
  providerId: IdSchema,
  maskedIdentifier: z.string(),
  /** Name returned by the destination provider. Null if it could not be looked up. */
  name: z.string().nullable(),
  nameConfirmed: z.boolean(),
});
export type ResolvedDestination = z.infer<typeof ResolvedDestinationSchema>;

export const QuoteRequestSchema = z.object({
  sourceAccountId: IdSchema,
  destination: DestinationSchema,
  amount: AmountSchema,
  currency: CurrencySchema,
});
export type QuoteRequest = z.infer<typeof QuoteRequestSchema>;

export const QuoteSchema = z.object({
  id: IdSchema,
  sourceAccountId: IdSchema,
  destination: ResolvedDestinationSchema,
  amount: AmountSchema,
  fee: AmountSchema,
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
  sourceProviderId: IdSchema,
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
      method: z.enum(['USSD_PUSH', 'APP_PROMPT', 'BANK_OTP', 'NONE']),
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
    cursor: z.string(),
    limit: z.number().int(),
  })
  .partial();
export type TransferFilter = z.infer<typeof TransferFilterSchema>;
