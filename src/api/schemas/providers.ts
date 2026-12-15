import { z } from 'zod';

import { AmountSchema, CurrencySchema, IdSchema } from './common';

export const CapabilitySchema = z.enum([
  'ACCOUNT_VERIFY',
  'BALANCE_INQUIRY',
  'TRANSACTION_HISTORY',
  'WALLET_TO_WALLET',
  'WALLET_TO_BANK',
  'BANK_TO_WALLET',
  'BANK_TO_BANK',
  'PAYMENT_STATUS',
  'REFUND',
]);
export type Capability = z.infer<typeof CapabilitySchema>;

export const ProviderKindSchema = z.enum(['MOBILE_MONEY', 'BANK']);
export type ProviderKind = z.infer<typeof ProviderKindSchema>;

export const ProviderSchema = z.object({
  id: IdSchema,
  name: z.string(),
  shortName: z.string(),
  kind: ProviderKindSchema,
  country: z.enum(['TZ', 'KE', 'UG']),
  /** Approved logo asset URL. Null until the provider has approved one; the app shows a monogram. */
  logoUrl: z.string().nullable(),
  /** True when the provider is reachable right now. */
  available: z.boolean(),
});
export type Provider = z.infer<typeof ProviderSchema>;

export const TransferLimitSchema = z.object({
  currency: CurrencySchema,
  min: AmountSchema,
  max: AmountSchema,
  dailyMax: AmountSchema,
});
export type TransferLimit = z.infer<typeof TransferLimitSchema>;

export const ProviderCapabilitiesSchema = z.object({
  providerId: IdSchema,
  capabilities: z.array(CapabilitySchema),
  /**
   * Providers this one can currently send to (enabled corridors). Not in the original contract;
   * see README "needs backend contract".
   */
  sendDestinations: z.array(IdSchema),
  limits: z.array(TransferLimitSchema),
  /** How the customer approves a payment with this provider (shown on Authorize). */
  authorizationMethod: z.enum(['USSD_PUSH', 'APP_PROMPT', 'BANK_OTP', 'NONE']),
});
export type ProviderCapabilities = z.infer<typeof ProviderCapabilitiesSchema>;

export const ConnectionFieldSchema = z.object({
  key: z.string(),
  kind: z.enum(['PHONE', 'ACCOUNT_NUMBER', 'TEXT']),
  /** i18n key for the label, resolved by the app. */
  labelKey: z.string(),
  minLength: z.number().int().optional(),
  maxLength: z.number().int().optional(),
});
export type ConnectionField = z.infer<typeof ConnectionFieldSchema>;

export const ConnectionMethodSchema = z.object({
  id: IdSchema,
  type: z.enum(['PHONE_OTP', 'USSD_PUSH', 'BANK_OTP', 'BANK_REDIRECT']),
  fields: z.array(ConnectionFieldSchema),
  /** What the customer will be asked to approve, as permissions the app shows on Consent. */
  permissions: z.array(z.enum(['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS', 'INITIATE_PAYMENTS'])),
  consentValidityDays: z.number().int().positive(),
});
export type ConnectionMethod = z.infer<typeof ConnectionMethodSchema>;
