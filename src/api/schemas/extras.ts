import { z } from 'zod';

import { IdSchema, IsoDateSchema } from './common';
import { PermissionSchema } from './accounts';

/**
 * Endpoints in this file have NO backend contract yet. They are part of ApiClient and the mock
 * so the UI can be built; see README "Needs backend contract".
 */

export const NotificationSchema = z.object({
  id: IdSchema,
  kind: z.enum(['TRANSFER', 'ACCOUNT', 'SECURITY', 'KYC', 'GENERAL']),
  title: z.string(),
  body: z.string(),
  transferId: IdSchema.nullable(),
  accountId: IdSchema.nullable(),
  read: z.boolean(),
  createdAt: IsoDateSchema,
});
export type AppNotification = z.infer<typeof NotificationSchema>;

export const NotificationSettingsSchema = z.object({
  transferUpdates: z.boolean(),
  securityAlerts: z.literal(true),
  balanceReminders: z.boolean(),
  productNews: z.boolean(),
  sms: z.boolean(),
});
export type NotificationSettings = z.infer<typeof NotificationSettingsSchema>;

export const ConsentSchema = z.object({
  accountId: IdSchema,
  permissions: z.array(PermissionSchema),
  grantedAt: IsoDateSchema,
  expiresAt: IsoDateSchema.nullable(),
});
export type Consent = z.infer<typeof ConsentSchema>;

/** A customer asking Welipa to add a bank or mobile money service it doesn't list. Not an integration. */
export const ProviderRequestInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  country: z.enum(['TZ', 'KE', 'UG', 'RW']),
  category: z.enum(['MOBILE_MONEY', 'BANK', 'MICROFINANCE']),
});
export type ProviderRequestInput = z.infer<typeof ProviderRequestInputSchema>;

export const ProviderRequestSchema = ProviderRequestInputSchema.extend({
  id: IdSchema,
  /** Received only: a request never means the provider is available. */
  status: z.literal('RECEIVED'),
  createdAt: IsoDateSchema,
});
export type ProviderRequest = z.infer<typeof ProviderRequestSchema>;
