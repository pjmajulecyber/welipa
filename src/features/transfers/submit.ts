import type { ApiClient } from '@/api/client';
import { ApiError, isApiError } from '@/api/errors';
import type { Transfer } from '@/api/schemas';
import { logger } from '@/lib/logger';
import { deleteSecure, getSecure, SECURE_KEYS, setSecure } from '@/lib/secureStorage';

/**
 * A payment the customer pressed Send on. Saved to secure storage BEFORE the request goes out,
 * so that if the reply is lost or the app is closed, the same request (same Idempotency-Key)
 * is sent again instead of a new payment.
 */
export type PendingSubmission = {
  idempotencyKey: string;
  quoteId: string;
  note?: string;
  startedAt: string;
  amount: string;
  currency: string;
  /** Set once the server has confirmed it holds the transfer. */
  transferId?: string;
};

export async function savePending(p: PendingSubmission): Promise<void> {
  await setSecure(SECURE_KEYS.pendingTransfer, JSON.stringify(p));
}

export async function loadPending(): Promise<PendingSubmission | null> {
  const raw = await getSecure(SECURE_KEYS.pendingTransfer);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingSubmission;
  } catch {
    await deleteSecure(SECURE_KEYS.pendingTransfer);
    return null;
  }
}

export async function clearPending(): Promise<void> {
  await deleteSecure(SECURE_KEYS.pendingTransfer);
}

export type SubmitOutcome =
  | { kind: 'created'; transfer: Transfer }
  /** No reply, or a reply that doesn't say what happened. The payment may exist. */
  | { kind: 'uncertain'; error: ApiError }
  /** The server said no: no payment exists for this key. */
  | { kind: 'rejected'; error: ApiError };

/** Errors after which we cannot know whether the server created the transfer. */
const UNCERTAIN = new Set(['TIMEOUT', 'OFFLINE', 'SERVER_ERROR', 'UNKNOWN', 'PROVIDER_UNAVAILABLE']);

export function classifySubmitError(e: unknown): SubmitOutcome {
  const err = isApiError(e) ? e : new ApiError('UNKNOWN');
  // Session problems: the request may or may not have gone through; keep the key and retry later.
  if (UNCERTAIN.has(err.code) || err.code === 'SESSION_EXPIRED' || err.code === 'UNAUTHORIZED') return { kind: 'uncertain', error: err };
  return { kind: 'rejected', error: err };
}

/**
 * Sends (or re-sends) a pending submission. Always the same key, so repeating it can never
 * create a second payment.
 */
export async function submitPending(api: ApiClient, p: PendingSubmission): Promise<SubmitOutcome> {
  try {
    const transfer = await api.createTransfer({ quoteId: p.quoteId, ...(p.note ? { note: p.note } : {}) }, p.idempotencyKey);
    await savePending({ ...p, transferId: transfer.id });
    return { kind: 'created', transfer };
  } catch (e) {
    const outcome = classifySubmitError(e);
    logger.warn('transfer submit', { outcome: outcome.kind, code: outcome.kind === 'created' ? undefined : outcome.error.code });
    if (outcome.kind === 'rejected') await clearPending();
    return outcome;
  }
}

/**
 * On start-up (and on demand): finish any submission whose outcome we never learned.
 * Returns null when there is nothing to recover.
 */
export async function recoverPending(api: ApiClient): Promise<SubmitOutcome | null> {
  const p = await loadPending();
  if (!p) return null;
  if (p.transferId) {
    // Already known to the server; it shows in Activity. Nothing left to recover.
    await clearPending();
    return null;
  }
  return submitPending(api, p);
}
