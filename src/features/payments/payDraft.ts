import { create } from 'zustand';

import type { MerchantDetails, ResolvedQr } from '@/api/schemas';

type MerchantQr = Extract<ResolvedQr, { type: 'MERCHANT' }>;

/** The merchant being paid, as verified by the backend (from a scanned code or a till lookup). Memory only. */
type PayDraft = {
  merchant: MerchantDetails | null;
  /** Present when the merchant came from a scanned code: dynamic codes fix the amount and reference. */
  qr: Pick<MerchantQr, 'qrId' | 'format' | 'dynamic' | 'amount' | 'reference' | 'expiresAt'> | null;
  fromQr: (r: MerchantQr) => void;
  fromLookup: (m: MerchantDetails) => void;
  reset: () => void;
};

export const usePayDraft = create<PayDraft>((set) => ({
  merchant: null,
  qr: null,
  fromQr: (r) =>
    set({
      merchant: { ...r.merchant, currency: r.currency },
      qr: { qrId: r.qrId, format: r.format, dynamic: r.dynamic, amount: r.amount, reference: r.reference, expiresAt: r.expiresAt },
    }),
  fromLookup: (merchant) => set({ merchant, qr: null }),
  reset: () => set({ merchant: null, qr: null }),
}));
