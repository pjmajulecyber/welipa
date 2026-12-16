/**
 * EMVCo merchant-presented QR (the base of KE-QR and most national QR schemes): TLV parsing,
 * CRC check and building. This only checks the format. Whether a merchant is real, and what it
 * may be paid with, is always decided by the backend (`resolveQr`).
 */

export type Tlv = { tag: string; value: string };

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as EMVCo requires for tag 63. */
export function crc16(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Splits "ttllvalue…" into fields. Returns null if the lengths don't add up. */
export function parseTlv(s: string): Tlv[] | null {
  const out: Tlv[] = [];
  let i = 0;
  while (i < s.length) {
    if (i + 4 > s.length) return null;
    const tag = s.slice(i, i + 2);
    const len = Number(s.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(s.slice(i + 2, i + 4)) || i + 4 + len > s.length) return null;
    out.push({ tag, value: s.slice(i + 4, i + 4 + len) });
    i += 4 + len;
  }
  return out;
}

export function tlv(tag: string, value: string): string {
  if (value.length > 99) throw new Error('TLV value too long');
  return `${tag}${String(value.length).padStart(2, '0')}${value}`;
}

/** Appends tag 63 with the correct CRC. */
export function withCrc(body: string): string {
  const pre = `${body}6304`;
  return pre + crc16(pre);
}

export type EmvQr = {
  /** 11 static, 12 dynamic (tag 01). */
  dynamic: boolean;
  /** Merchant account templates (tags 26–51): globally unique id (sub-tag 00) and account (sub-tag 01). */
  accounts: { tag: string; guid: string | null; account: string | null }[];
  merchantCategory: string | null;
  currencyNumeric: string | null;
  amount: string | null;
  country: string | null;
  merchantName: string | null;
  city: string | null;
  /** Bill / reference number from additional data (tag 62, sub-tag 01 or 05). */
  reference: string | null;
};

export type EmvError = 'NOT_EMV' | 'BAD_LENGTH' | 'BAD_CRC' | 'MISSING_FIELDS' | 'BAD_AMOUNT';

export function parseEmvQr(raw: string): { ok: true; qr: EmvQr } | { ok: false; error: EmvError } {
  const s = raw.trim();
  if (!s.startsWith('000201')) return { ok: false, error: 'NOT_EMV' };
  const fields = parseTlv(s);
  if (!fields) return { ok: false, error: 'BAD_LENGTH' };
  const crcField = fields[fields.length - 1];
  if (!crcField || crcField.tag !== '63' || crcField.value.length !== 4) return { ok: false, error: 'BAD_CRC' };
  if (crc16(s.slice(0, -4)) !== crcField.value.toUpperCase()) return { ok: false, error: 'BAD_CRC' };
  const get = (t: string) => fields.find((f) => f.tag === t)?.value ?? null;
  const accounts = fields
    .filter((f) => Number(f.tag) >= 26 && Number(f.tag) <= 51)
    .map((f) => {
      const sub = parseTlv(f.value) ?? [];
      return { tag: f.tag, guid: sub.find((x) => x.tag === '00')?.value ?? null, account: sub.find((x) => x.tag === '01')?.value ?? null };
    });
  const extra = parseTlv(get('62') ?? '') ?? [];
  const amount = get('54');
  if (amount !== null && !/^\d+(\.\d{1,2})?$/.test(amount)) return { ok: false, error: 'BAD_AMOUNT' };
  const qr: EmvQr = {
    dynamic: get('01') === '12',
    accounts,
    merchantCategory: get('52'),
    currencyNumeric: get('53'),
    amount,
    country: get('58'),
    merchantName: get('59'),
    city: get('60'),
    reference: extra.find((x) => x.tag === '05')?.value ?? extra.find((x) => x.tag === '01')?.value ?? null,
  };
  if (accounts.length === 0 || !qr.merchantName || !qr.currencyNumeric || !qr.country) return { ok: false, error: 'MISSING_FIELDS' };
  return { ok: true, qr };
}
