import { CURRENCY_BY_NUMERIC } from '@/config/market';

import { parseEmvQr, type EmvError } from './emv';
import { parseWelipaQr } from './welipa';

export * from './emv';
export * from './welipa';

export type QrCheck =
  | { ok: true; format: 'WELIPA' | 'EMVCO'; summary: { amount: string | null; currency: string | null; dynamic: boolean } }
  | { ok: false; reason: 'UNSUPPORTED' | 'DAMAGED' | 'CURRENCY' };

/**
 * Local check before anything is sent to the backend: is this a payment QR we understand, and is it intact?
 * It never decides who gets paid; that comes from the backend.
 */
export function checkQr(raw: string, supportedCurrencies: string[]): QrCheck {
  const w = parseWelipaQr(raw);
  if (w) {
    if (w.currency && !supportedCurrencies.includes(w.currency)) return { ok: false, reason: 'CURRENCY' };
    return { ok: true, format: 'WELIPA', summary: { amount: w.amount, currency: w.currency, dynamic: w.amount !== null } };
  }
  if (raw.trim().startsWith('welipa:')) return { ok: false, reason: 'DAMAGED' };
  const e = parseEmvQr(raw);
  if (!e.ok) return { ok: false, reason: (e.error as EmvError) === 'NOT_EMV' ? 'UNSUPPORTED' : 'DAMAGED' };
  const currency = e.qr.currencyNumeric ? (CURRENCY_BY_NUMERIC[e.qr.currencyNumeric] ?? null) : null;
  if (!currency || !supportedCurrencies.includes(currency)) return { ok: false, reason: 'CURRENCY' };
  return { ok: true, format: 'EMVCO', summary: { amount: e.qr.amount, currency, dynamic: e.qr.dynamic } };
}
