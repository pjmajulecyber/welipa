import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

import { useApi } from '@/api/ApiProvider';
import type { QuoteRequest, Transfer, TransferFilter } from '@/api/schemas';

import { qk } from '../queryKeys';
import { presentStatus } from './status';
import { loadPending, type PendingSubmission, savePending, type SubmitOutcome, submitPending } from './submit';

export function useTransfers(filter?: TransferFilter) {
  const api = useApi();
  return useQuery({
    queryKey: qk.transfers(filter),
    queryFn: () => api.listTransfers(filter),
    // Keep unfinished transfers fresh on lists too.
    refetchInterval: (q) => (q.state.data?.items.some((t) => !presentStatus(t.status).terminal) ? 15_000 : false),
  });
}

/**
 * Polling while a transfer is unfinished: every 2 s right after something happened, then
 * backing off the longer nothing changes (5 s, 15 s, then every 30 s).
 */
export function pollDelay(msSinceLastChange: number): number {
  if (msSinceLastChange < 45_000) return 2_000;
  if (msSinceLastChange < 2 * 60_000) return 5_000;
  if (msSinceLastChange < 10 * 60_000) return 15_000;
  return 30_000;
}

/** When each transfer last changed (or the customer last acted on it), as seen by this app. */
const lastActivity = new Map<string, number>();
export function markTransferActivity(id: string) {
  lastActivity.set(id, Date.now());
}

export function useTransfer(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  const lastStatus = useRef<string | null>(null);
  return useQuery({
    queryKey: qk.transfer(id),
    queryFn: async () => {
      const t = await api.getTransfer(id);
      if (t.status !== lastStatus.current || !lastActivity.has(id)) markTransferActivity(id);
      lastStatus.current = t.status;
      if (presentStatus(t.status).terminal) void qc.invalidateQueries({ queryKey: qk.transfersAll });
      return t;
    },
    initialData: () => {
      for (const [, data] of qc.getQueriesData<{ items: Transfer[] }>({ queryKey: qk.transfersAll })) {
        const hit = data?.items?.find((t) => t.id === id);
        if (hit) return hit;
      }
      return undefined;
    },
    initialDataUpdatedAt: 0,
    refetchInterval: (q) =>
      q.state.data && presentStatus(q.state.data.status).terminal ? false : pollDelay(Date.now() - (lastActivity.get(id) ?? Date.now())),
    refetchIntervalInBackground: false,
  });
}

export function useCreateQuote() {
  const api = useApi();
  return useMutation({ mutationFn: (req: QuoteRequest) => api.createQuote(req) });
}

function useTransferMutation(fn: (id: string) => Promise<Transfer>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (t) => {
      markTransferActivity(t.id);
      qc.setQueryData(qk.transfer(t.id), t);
      void qc.invalidateQueries({ queryKey: qk.transfersAll });
    },
  });
}

export function useAuthorizeTransfer() {
  const api = useApi();
  return useTransferMutation((id) => api.authorizeTransfer(id));
}

export function useCancelTransfer() {
  const api = useApi();
  return useTransferMutation((id) => api.cancelTransfer(id));
}

export type SubmitState =
  | { phase: 'idle' }
  | { phase: 'submitting' }
  | { phase: 'checking'; outcome: Extract<SubmitOutcome, { kind: 'uncertain' }>; retrying: boolean }
  | { phase: 'created'; transfer: Transfer }
  | { phase: 'rejected'; outcome: Extract<SubmitOutcome, { kind: 'rejected' }> };

const RETRY_MS = [3_000, 5_000, 10_000, 20_000, 30_000];

/**
 * Submit with exactly-once semantics from the customer's side:
 * - the pending submission (with its key) is saved before the request is sent;
 * - a second press while one is in flight does nothing;
 * - an uncertain outcome is shown as Checking and retried with the same key until we know.
 */
export function useSubmitTransfer(onCreated: (t: Transfer) => void, onRejected?: () => void) {
  const api = useApi();
  const qc = useQueryClient();
  const [state, setState] = useState<SubmitState>({ phase: 'idle' });
  const inFlight = useRef(false);
  const pending = useRef<PendingSubmission | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCount = useRef(0);
  const onCreatedRef = useRef(onCreated);
  const onRejectedRef = useRef(onRejected);
  useEffect(() => {
    onCreatedRef.current = onCreated;
    onRejectedRef.current = onRejected;
  }, [onCreated, onRejected]);

  const handle = useCallback(
    (outcome: SubmitOutcome, attempt: () => void) => {
      if (outcome.kind === 'created') {
        qc.setQueryData(qk.transfer(outcome.transfer.id), outcome.transfer);
        void qc.invalidateQueries({ queryKey: qk.transfersAll });
        setState({ phase: 'created', transfer: outcome.transfer });
        onCreatedRef.current(outcome.transfer);
      } else if (outcome.kind === 'rejected') {
        // No payment exists for this key; the customer may try again as a fresh submission.
        pending.current = null;
        retryCount.current = 0;
        setState({ phase: 'rejected', outcome });
        onRejectedRef.current?.();
      } else {
        setState({ phase: 'checking', outcome, retrying: false });
        const delay = RETRY_MS[Math.min(retryCount.current, RETRY_MS.length - 1)] as number;
        retryCount.current += 1;
        retryTimer.current = setTimeout(attempt, delay);
      }
    },
    [qc],
  );

  const attempt = useCallback(async () => {
    const p = pending.current;
    if (!p || inFlight.current) return;
    inFlight.current = true;
    setState((s) => (s.phase === 'checking' ? { ...s, retrying: true } : { phase: 'submitting' }));
    try {
      const outcome = await submitPending(api, p);
      handle(outcome, () => void attempt());
    } finally {
      inFlight.current = false;
    }
  }, [api, handle]);

  const submit = useCallback(
    async (p: Omit<PendingSubmission, 'startedAt'>) => {
      if (inFlight.current || pending.current) return; // double tap, or already submitted this intent
      inFlight.current = true;
      setState({ phase: 'submitting' });
      const full: PendingSubmission = { ...p, startedAt: new Date().toISOString() };
      try {
        // Persist BEFORE sending.
        await savePending(full);
        pending.current = full;
      } finally {
        inFlight.current = false;
      }
      await attempt();
    },
    [attempt],
  );

  /** After a definitive refusal the customer may try again (with a new quote and key). */
  const resetAfterRejection = useCallback(() => {
    pending.current = null;
    retryCount.current = 0;
    setState({ phase: 'idle' });
  }, []);

  const checkNow = useCallback(() => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
    void attempt();
  }, [attempt]);

  useEffect(
    () => () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    },
    [],
  );

  return { state, submit, checkNow, resetAfterRejection };
}

/** The saved submission whose outcome is still unknown, if any (for the Transfer tab banner). */
export function usePendingSubmission() {
  return useQuery({ queryKey: ['transfers', 'pending-submission'], queryFn: loadPending, staleTime: 0 });
}

/** Paged transfer history for Activity (server-side search; status groups filtered here). */
export function useTransferHistory(q: string, filter: TransferFilter = {}) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: [...qk.transfersAll, 'history', q, filter],
    queryFn: ({ pageParam }) => api.listTransfers({ limit: 20, ...filter, ...(q ? { q } : {}), ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: '' as string,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: (query) => (query.state.data?.pages.some((p) => p.items.some((t) => !presentStatus(t.status).terminal)) ? 15_000 : false),
  });
}
