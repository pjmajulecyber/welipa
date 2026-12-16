import { z } from 'zod';

import { AmountSchema, CurrencySchema, IdSchema, IsoDateSchema } from './common';
import { DestinationSchema, MerchantSummarySchema, SourceKindSchema } from './transfers';

// ---------- Recipients ----------

/** A Welipa customer found by Welipa ID or phone. Only what the recipient allows to be shown. */
export const WelipaUserSchema = z.object({
  welipaId: z.string(),
  name: z.string(),
  maskedPhone: z.string(),
});
export type WelipaUser = z.infer<typeof WelipaUserSchema>;

/** Saved (customer chose to keep) or recent (server remembers recent sends) recipient. */
export const BeneficiarySchema = z.object({
  id: IdSchema,
  kind: z.enum(['WELIPA_USER', 'MOBILE_MONEY', 'BANK']),
  name: z.string().nullable(),
  /** Directory / backend provider id; "welipa" for Welipa users. */
  providerId: IdSchema,
  maskedIdentifier: z.string(),
  saved: z.boolean(),
  timesUsed: z.number().int(),
  lastUsedAt: IsoDateSchema.nullable(),
});
export type Beneficiary = z.infer<typeof BeneficiarySchema>;

export const SaveBeneficiaryRequestSchema = z.object({
  destination: DestinationSchema,
  name: z.string().max(60).nullable(),
});
export type SaveBeneficiaryRequest = z.infer<typeof SaveBeneficiaryRequestSchema>;

// ---------- Receive ----------

export const ReceiveDetailsSchema = z.object({
  welipaId: z.string(),
  name: z.string().nullable(),
  maskedPhone: z.string(),
  currency: CurrencySchema,
  /** Static personal QR. Contains no phone number. */
  qrPayload: z.string(),
});
export type ReceiveDetails = z.infer<typeof ReceiveDetailsSchema>;

export const PaymentRequestInputSchema = z.object({
  amount: AmountSchema,
  currency: CurrencySchema,
  note: z.string().max(80).nullable(),
});
export type PaymentRequestInput = z.infer<typeof PaymentRequestInputSchema>;

export const PaymentRequestSchema = PaymentRequestInputSchema.extend({
  id: IdSchema,
  welipaId: z.string(),
  qrPayload: z.string(),
  /** Link that opens the request, when the backend offers one. */
  shareUrl: z.string().nullable(),
  status: z.enum(['OPEN', 'PAID', 'EXPIRED', 'CANCELLED']),
  expiresAt: IsoDateSchema,
  createdAt: IsoDateSchema,
});
export type PaymentRequest = z.infer<typeof PaymentRequestSchema>;

// ---------- QR and merchants ----------

export const SourceOptionsRequestSchema = z.object({ destination: DestinationSchema });

export const QrResolveRequestSchema = z.object({ payload: z.string().min(8).max(1024) });

export const ResolvedQrSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('MERCHANT'),
    qrId: IdSchema,
    format: z.enum(['WELIPA', 'KE_QR', 'EMVCO']),
    /** Dynamic QR: amount and reference fixed by the merchant. */
    dynamic: z.boolean(),
    merchant: MerchantSummarySchema.extend({ city: z.string().nullable(), country: z.string() }),
    amount: AmountSchema.nullable(),
    currency: CurrencySchema,
    reference: z.string().nullable(),
    expiresAt: IsoDateSchema.nullable(),
  }),
  z.object({
    type: z.literal('PERSON'),
    qrId: IdSchema,
    format: z.literal('WELIPA'),
    person: WelipaUserSchema,
    amount: AmountSchema.nullable(),
    currency: CurrencySchema,
    paymentRequestId: IdSchema.nullable(),
    note: z.string().nullable(),
  }),
]);
export type ResolvedQr = z.infer<typeof ResolvedQrSchema>;

/** One way to pay this merchant for this amount. The backend returns only eligible options. */
export const PaymentOptionSchema = z.object({
  sourceKind: SourceKindSchema,
  sourceId: IdSchema,
  /** Fee the customer pays with this option, if known before quoting. */
  feeHint: AmountSchema.nullable(),
});
export type PaymentOption = z.infer<typeof PaymentOptionSchema>;

export const PaymentOptionsSchema = z.object({
  merchantId: IdSchema,
  currency: CurrencySchema,
  options: z.array(PaymentOptionSchema),
});
export type PaymentOptions = z.infer<typeof PaymentOptionsSchema>;

/** Sources the customer can use to pay a destination (e.g. their wallet), regardless of amount. */
export const SourceOptionsSchema = z.object({ currency: CurrencySchema, options: z.array(PaymentOptionSchema) });
export type SourceOptions = z.infer<typeof SourceOptionsSchema>;

/** Own accounts the wallet can pay out to. */
export const PayoutAccountsSchema = z.object({ currency: CurrencySchema, accountIds: z.array(IdSchema) });
export type PayoutAccounts = z.infer<typeof PayoutAccountsSchema>;

export const MerchantDetailsSchema = MerchantSummarySchema.extend({ city: z.string().nullable(), country: z.string(), currency: CurrencySchema });
export type MerchantDetails = z.infer<typeof MerchantDetailsSchema>;

// ---------- Spending summary ----------

/**
 * Money that left the customer in a period, totalled by the backend from SUCCESSFUL payments only.
 * One entry per currency: currencies are never added together.
 */
export const SpendingSummarySchema = z.object({
  from: IsoDateSchema,
  to: IsoDateSchema,
  currencies: z.array(
    z.object({
      currency: CurrencySchema,
      total: AmountSchema,
      count: z.number().int(),
      byKind: z.array(z.object({ kind: z.enum(['TRANSFER', 'MERCHANT_PAYMENT', 'WALLET_TOP_UP', 'WALLET_WITHDRAWAL']), total: AmountSchema, count: z.number().int() })),
    }),
  ),
});
export type SpendingSummary = z.infer<typeof SpendingSummarySchema>;

// ---------- Cards ----------

/**
 * A card tokenised by the card processor. Welipa never receives the card number or CVV: only the
 * processor's token reference (kept server-side), brand, funding type, last 4 digits and expiry.
 */
export const CardSchema = z.object({
  id: IdSchema,
  brand: z.enum(['VISA', 'MASTERCARD']),
  funding: z.enum(['DEBIT', 'CREDIT']),
  last4: z.string().regex(/^\d{4}$/),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int(),
  issuerName: z.string().nullable(),
  currency: CurrencySchema,
  status: z.enum(['ACTIVE', 'EXPIRED', 'SUSPENDED']),
  isDefault: z.boolean(),
  addedAt: IsoDateSchema,
});
export type Card = z.infer<typeof CardSchema>;

export const CardEnrollmentSchema = z.object({
  id: IdSchema,
  status: z.enum(['PENDING', 'COMPLETED', 'FAILED', 'EXPIRED']),
  /** The processor's hosted card form. The app opens it; it never shows its own card-number field. */
  hostedUrl: z.string(),
  processor: z.string(),
  expiresAt: IsoDateSchema,
  card: CardSchema.nullable(),
  failureReason: z.string().nullable(),
});
export type CardEnrollment = z.infer<typeof CardEnrollmentSchema>;

export const CardPreferencesSchema = z.object({
  /** Which source Scan & Pay suggests first, when that source is eligible. */
  preferredMerchantSource: SourceKindSchema,
  allowOnlinePayments: z.boolean(),
  notifyEveryCardPayment: z.boolean(),
});
export type CardPreferences = z.infer<typeof CardPreferencesSchema>;
