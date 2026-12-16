import { merchantQr, personQr, tlv, withCrc } from '@/lib/qr';

/**
 * DEMO ONLY: sample codes for testing Scan & Pay without a printed QR (e.g. the web preview).
 * The merchants and the `ke.welipa.demo` GUID are fictional; real KE-QR GUIDs come from the PSP.
 */
function keQr(till: string, name: string, opts: { amount?: string; reference?: string } = {}) {
  return withCrc(
    tlv('00', '01') +
      tlv('01', opts.amount ? '12' : '11') +
      tlv('29', tlv('00', 'ke.welipa.demo') + tlv('01', till)) +
      tlv('52', '5912') +
      tlv('53', '404') +
      (opts.amount ? tlv('54', opts.amount) : '') +
      tlv('58', 'KE') +
      tlv('59', name) +
      tlv('60', 'Nairobi') +
      (opts.reference ? tlv('62', tlv('05', opts.reference)) : ''),
  );
}

export type DemoCode = { key: string; label: string; payload: string };

export function demoQrCodes(): DemoCode[] {
  const kilele = keQr('512340', 'Kilele Pharmacy');
  return [
    { key: 'ke-static', label: 'KE-QR · Kilele Pharmacy (you enter the amount)', payload: kilele },
    { key: 'ke-dynamic', label: 'KE-QR · Kilele Pharmacy, KES 1,250, ref INV-2041', payload: keQr('512340', 'Kilele Pharmacy', { amount: '1250', reference: 'INV-2041' }) },
    { key: 'welipa-merchant', label: 'Welipa merchant QR · Savanna Coffee House', payload: merchantQr('m-savanna') },
    { key: 'person', label: 'Personal QR · Wanjiru Kamau', payload: personQr('WLP-K7Q2-4815') },
    { key: 'person-amount', label: 'Payment request · Otieno Odhiambo, KES 500', payload: personQr('WLP-M3X9-2207', { amount: '500', currency: 'KES' }) },
    { key: 'damaged', label: 'Damaged code (fails the checksum)', payload: `${kilele.slice(0, -1)}0` },
  ];
}
