/**
 * Welipa's own QR payloads. They carry identifiers only (never a phone number, name or balance);
 * the backend resolves them to verified details.
 *
 *   welipa://p/<welipaId>[?a=<amount>&c=<currency>&r=<paymentRequestId>]   personal receive QR
 *   welipa://m/<merchantId>[?a=<amount>&c=<currency>&ref=<reference>]      Welipa merchant QR
 */
export type WelipaQr =
  | { kind: 'PERSON'; welipaId: string; amount: string | null; currency: string | null; requestId: string | null }
  | { kind: 'MERCHANT'; merchantId: string; amount: string | null; currency: string | null; reference: string | null };

const ID = /^[A-Za-z0-9-]{3,40}$/;

export function parseWelipaQr(raw: string): WelipaQr | null {
  const m = /^welipa:\/\/([pm])\/([^?#\s]+)(?:\?([^#\s]*))?$/.exec(raw.trim());
  if (!m) return null;
  const [, kind, id, query] = m;
  if (!id || !ID.test(id)) return null;
  const q = new Map<string, string>();
  for (const part of (query ?? '').split('&').filter(Boolean)) {
    const [k, v = ''] = part.split('=');
    if (k) q.set(k, decodeURIComponent(v));
  }
  const amount = q.get('a') ?? null;
  if (amount !== null && !/^\d+(\.\d{1,2})?$/.test(amount)) return null;
  const currency = q.get('c') ?? null;
  if (currency !== null && !/^[A-Z]{3}$/.test(currency)) return null;
  return kind === 'p'
    ? { kind: 'PERSON', welipaId: id, amount, currency, requestId: q.get('r') ?? null }
    : { kind: 'MERCHANT', merchantId: id, amount, currency, reference: q.get('ref') ?? null };
}

export function personQr(welipaId: string, opts: { amount?: string; currency?: string; requestId?: string } = {}): string {
  const q = [opts.amount ? `a=${opts.amount}` : '', opts.currency ? `c=${opts.currency}` : '', opts.requestId ? `r=${encodeURIComponent(opts.requestId)}` : ''].filter(Boolean).join('&');
  return `welipa://p/${welipaId}${q ? `?${q}` : ''}`;
}

export function merchantQr(merchantId: string, opts: { amount?: string; currency?: string; reference?: string } = {}): string {
  const q = [opts.amount ? `a=${opts.amount}` : '', opts.currency ? `c=${opts.currency}` : '', opts.reference ? `ref=${encodeURIComponent(opts.reference)}` : ''].filter(Boolean).join('&');
  return `welipa://m/${merchantId}${q ? `?${q}` : ''}`;
}
