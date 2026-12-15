import { z } from 'zod';

/** Decimal amount on the wire: always a string, never a JSON number. */
export const AmountSchema = z.string().regex(/^-?\d+(\.\d+)?$/, 'Amount must be a decimal string');
export const CurrencySchema = z.string().regex(/^[A-Z]{3}$/);
export const IsoDateSchema = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid timestamp');
export const IdSchema = z.string().min(1);

export const MoneySchema = z.object({ amount: AmountSchema, currency: CurrencySchema });
export type Money = z.infer<typeof MoneySchema>;

export const ApiErrorCodeSchema = z.enum([
  'OFFLINE',
  'TIMEOUT',
  'UNAUTHORIZED',
  'SESSION_EXPIRED',
  'ACCOUNT_LOCKED',
  'VALIDATION',
  'INVALID_OTP',
  'NOT_FOUND',
  'CONFLICT',
  'PROVIDER_UNAVAILABLE',
  'INSUFFICIENT_FUNDS',
  'INVALID_DESTINATION',
  'LIMIT_EXCEEDED',
  'QUOTE_EXPIRED',
  'QUOTE_CHANGED',
  'CORRIDOR_UNAVAILABLE',
  'CAPABILITY_MISSING',
  'KYC_REQUIRED',
  'NOT_CANCELLABLE',
  'SERVER_ERROR',
  'UNKNOWN',
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string().optional(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});

export function paginated<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}
