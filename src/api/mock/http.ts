import type { TransportResponse } from '../transport';

/** Error the mock backend returns as `{ error: { code, message, details } }` with an HTTP status. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
  }
}

export const ok = (body: unknown, status = 200): TransportResponse => ({ status, body });
export const nanoid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) throw new HttpError(422, 'VALIDATION', 'Invalid request');
  return r.data;
}
