import { z } from 'zod';

import { IdSchema, IsoDateSchema } from './common';

export const PhoneE164Schema = z.string().regex(/^\+\d{10,15}$/);

export const RegisterRequestSchema = z.object({ phone: PhoneE164Schema, language: z.enum(['en', 'sw']) });
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const OtpChallengeSchema = z.object({
  challengeId: IdSchema,
  /** Seconds until a new code may be requested. */
  resendAfterSeconds: z.number().int().nonnegative(),
  expiresAt: IsoDateSchema,
  /** Length of the code that was sent. */
  codeLength: z.number().int().min(4).max(8),
});
export type OtpChallenge = z.infer<typeof OtpChallengeSchema>;

export const VerifyPhoneRequestSchema = z.object({ challengeId: IdSchema, code: z.string().regex(/^\d{4,8}$/) });
export type VerifyPhoneRequest = z.infer<typeof VerifyPhoneRequestSchema>;

export const TokensSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  accessTokenExpiresAt: IsoDateSchema,
});
export type Tokens = z.infer<typeof TokensSchema>;

export const AuthResultSchema = z.object({
  tokens: TokensSchema,
  isNewUser: z.boolean(),
});
export type AuthResult = z.infer<typeof AuthResultSchema>;

/**
 * Login is phone + OTP (device-bound). The Universal Money passcode is checked on the device
 * for app unlock and is never sent anywhere. It is unrelated to any provider PIN.
 */
export const LoginRequestSchema = z.object({ phone: PhoneE164Schema, deviceId: IdSchema });
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RefreshRequestSchema = z.object({ refreshToken: z.string().min(1) });

export const RecoveryRequestSchema = z.object({ phone: PhoneE164Schema });
export type RecoveryRequest = z.infer<typeof RecoveryRequestSchema>;

export const KycStatusValueSchema = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED']);
export type KycStatusValue = z.infer<typeof KycStatusValueSchema>;

export const MeSchema = z.object({
  id: IdSchema,
  phone: PhoneE164Schema,
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  email: z.string().nullable(),
  language: z.enum(['en', 'sw']),
  country: z.enum(['TZ', 'KE', 'UG']),
  kycStatus: KycStatusValueSchema,
  createdAt: IsoDateSchema,
});
export type Me = z.infer<typeof MeSchema>;

export const UpdateMeRequestSchema = z
  .object({
    firstName: z.string(),
    lastName: z.string(),
    email: z.string().nullable(),
    language: z.enum(['en', 'sw']),
  })
  .partial();
export type UpdateMeRequest = z.infer<typeof UpdateMeRequestSchema>;

export const DeviceSchema = z.object({
  id: IdSchema,
  name: z.string(),
  platform: z.enum(['android', 'ios', 'web']),
  lastActiveAt: IsoDateSchema,
  current: z.boolean(),
});
export type Device = z.infer<typeof DeviceSchema>;
