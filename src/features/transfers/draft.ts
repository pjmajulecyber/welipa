import { create } from 'zustand';

import type { Destination, Quote, SourceKind } from '@/api/schemas';
import { uuid } from '@/lib/id';

/** What changed between the quote the customer last saw and the new one. */
export type QuoteChange = 'fee' | 'total' | 'route' | 'name' | 'amount';

export function diffQuotes(prev: Quote | null, next: Quote): QuoteChange[] {
  if (!prev) return [];
  const out: QuoteChange[] = [];
  if (prev.amount !== next.amount) out.push('amount');
  if (prev.fee !== next.fee) out.push('fee');
  if (prev.total !== next.total) out.push('total');
  if (prev.route !== next.route) out.push('route');
  if (prev.destination.name !== next.destination.name) out.push('name');
  return out;
}

export function quoteSecondsLeft(quote: Pick<Quote, 'expiresAt'>, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(quote.expiresAt) - now) / 1000));
}

/**
 * The transfer being prepared. Memory only (it may hold a recipient's full number).
 * `idempotencyKey` is created at Review, once per intent, and survives re-quotes; it changes
 * only when a submission was definitively refused (no payment exists for that key).
 */
/** Which flow started the payment: decides the step labels and where "Done" returns to. */
export type DraftFlow = 'send' | 'merchant' | 'topUp' | 'withdraw';

/** Where each flow returns to once the payment exists. */
export const FLOW_HOME: Record<DraftFlow, string> = { send: '/transfer', merchant: '/payments', topUp: '/wallet', withdraw: '/wallet' };

type TransferDraft = {
  flow: DraftFlow;
  /** Account, wallet or card id (one id space; `sourceKind` says which). */
  sourceAccountId: string | null;
  sourceKind: SourceKind;
  /** Set when the recipient was chosen before the source (saved recipient, scanned QR): skip step 2. */
  destinationPreset: boolean;
  destination: Destination | null;
  amount: string;
  note: string;
  quote: Quote | null;
  previousQuote: Quote | null;
  changes: QuoteChange[];
  idempotencyKey: string | null;
  setSource: (id: string, kind?: SourceKind) => void;
  setDestination: (d: Destination) => void;
  /** Start a send to a recipient chosen first (e.g. from Payments or a scanned personal QR). */
  presetDestination: (d: Destination, amount?: string, note?: string) => void;
  /** Start a payment whose source, destination and amount are all known (merchant, wallet top-up/withdrawal). */
  prepare: (p: { flow: DraftFlow; sourceId: string; sourceKind: SourceKind; destination: Destination; amount: string; note?: string }) => void;
  setAmount: (amount: string, note: string) => void;
  setQuote: (q: Quote) => void;
  ensureKey: () => string;
  rotateKey: () => void;
  reset: () => void;
};

const empty = {
  flow: 'send' as DraftFlow,
  sourceAccountId: null,
  sourceKind: 'ACCOUNT' as SourceKind,
  destinationPreset: false,
  destination: null,
  amount: '',
  note: '',
  quote: null,
  previousQuote: null,
  changes: [] as QuoteChange[],
  idempotencyKey: null,
};

export const useTransferDraft = create<TransferDraft>((set, get) => ({
  ...empty,
  // Changing what is sent is a new intent: drop the quote and the key.
  setSource: (sourceAccountId, sourceKind = 'ACCOUNT') => {
    const { destination, destinationPreset, flow } = get();
    // A preset recipient survives choosing the source; anything else starts over.
    set({ ...empty, flow, sourceAccountId, sourceKind, ...(destinationPreset ? { destination, destinationPreset } : {}) });
  },
  presetDestination: (destination, amount = '', note = '') => set({ ...empty, destination, destinationPreset: true, amount, note }),
  prepare: ({ flow, sourceId, sourceKind, destination, amount, note = '' }) =>
    set({ ...empty, flow, sourceAccountId: sourceId, sourceKind, destination, destinationPreset: true, amount, note }),
  setDestination: (destination) => set({ destination, quote: null, previousQuote: null, changes: [], idempotencyKey: null }),
  setAmount: (amount, note) => set({ amount, note, quote: null, previousQuote: null, changes: [], idempotencyKey: null }),
  setQuote: (q) => {
    const prev = get().quote;
    set({ quote: q, previousQuote: prev, changes: diffQuotes(prev, q) });
  },
  ensureKey: () => {
    const existing = get().idempotencyKey;
    if (existing) return existing;
    const key = uuid();
    set({ idempotencyKey: key });
    return key;
  },
  rotateKey: () => set({ idempotencyKey: null }),
  reset: () => set(empty),
}));
