import { z } from 'zod';

import { AmountSchema, CurrencySchema, IdSchema, IsoDateSchema } from './common';
import { CapabilitySchema, ConnectionMethodSchema } from './providers';

export const AccessLevelSchema = z.enum(['CONNECTED', 'VERIFIED', 'TRANSACTION_ENABLED']);
export type AccessLevel = z.infer<typeof AccessLevelSchema>;

export const PermissionSchema = ConnectionMethodSchema.shape.permissions.element;
export type Permission = z.infer<typeof PermissionSchema>;

export const AccountSchema = z.object({
  id: IdSchema,
  providerId: IdSchema,
  /** Customer-chosen nickname. */
  alias: z.string().nullable(),
  /** Already masked by the server, e.g. "•••• 4567". The full identifier is never sent to the app. */
  maskedIdentifier: z.string(),
  holderName: z.string().nullable(),
  currency: CurrencySchema,
  accessLevel: AccessLevelSchema,
  /** Capabilities that apply to this account right now (provider capabilities ∩ granted permissions ∩ access level). */
  capabilities: z.array(CapabilitySchema),
  permissions: z.array(PermissionSchema),
  consentExpiresAt: IsoDateSchema.nullable(),
  isDefault: z.boolean(),
  connectedAt: IsoDateSchema,
});
export type Account = z.infer<typeof AccountSchema>;

export const BalanceSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('AVAILABLE'),
    accountId: IdSchema,
    available: AmountSchema,
    currency: CurrencySchema,
    asOf: IsoDateSchema,
  }),
  z.object({
    status: z.literal('UNSUPPORTED'),
    accountId: IdSchema,
    currency: CurrencySchema,
  }),
  z.object({
    status: z.literal('UNAVAILABLE'),
    accountId: IdSchema,
    currency: CurrencySchema,
    /** Last successful observation, if any. */
    lastKnown: z.object({ available: AmountSchema, asOf: IsoDateSchema }).nullable(),
    reason: z.string().nullable(),
  }),
]);
export type Balance = z.infer<typeof BalanceSchema>;

export const AccountTransactionSchema = z.object({
  id: IdSchema,
  accountId: IdSchema,
  direction: z.enum(['IN', 'OUT']),
  amount: AmountSchema,
  currency: CurrencySchema,
  description: z.string(),
  counterparty: z.string().nullable(),
  postedAt: IsoDateSchema,
  providerReference: z.string().nullable(),
});
export type AccountTransaction = z.infer<typeof AccountTransactionSchema>;

export const ConnectAccountRequestSchema = z.object({
  providerId: IdSchema,
  connectionMethodId: IdSchema,
  fields: z.record(z.string(), z.string()),
  permissions: z.array(PermissionSchema),
  consentAccepted: z.literal(true),
});
export type ConnectAccountRequest = z.infer<typeof ConnectAccountRequestSchema>;

export const AccountVerificationSchema = z.object({
  verificationId: IdSchema,
  method: z.enum(['OTP', 'USSD_PUSH', 'MICRO_DEPOSIT']),
  codeLength: z.number().int().nullable(),
  expiresAt: IsoDateSchema,
});
export type AccountVerification = z.infer<typeof AccountVerificationSchema>;

export const ConnectAccountResultSchema = z.object({
  account: AccountSchema,
  verification: AccountVerificationSchema,
});
export type ConnectAccountResult = z.infer<typeof ConnectAccountResultSchema>;

export const VerifyAccountRequestSchema = z.object({
  verificationId: IdSchema,
  code: z.string().regex(/^\d{4,8}$/).optional(),
});
export type VerifyAccountRequest = z.infer<typeof VerifyAccountRequestSchema>;
