import type { TFunction } from 'i18next';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { IS_MOCK } from '@/api/config';
import type { Transfer } from '@/api/schemas';
import { formatDate, formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';

import { presentStatus } from '../transfers/status';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

export type ReceiptParties = { from: string; to: string; providerName: string };

/** Receipt HTML. Only for SUCCESSFUL transfers: a receipt is a claim that money arrived. */
export function receiptHtml(tr: Transfer, parties: ReceiptParties, t: TFunction): string {
  if (!presentStatus(tr.status).moneyArrived) throw new Error('Receipt only for completed transfers');
  const d = new Date(tr.updatedAt);
  const rows: [string, string][] = [
    [t('receipt.status'), t('receipt.completed')],
    [t('receipt.from'), parties.from],
    [t('receipt.to'), parties.to],
    [t('receipt.amount'), formatMoney(tr.amount, tr.currency)],
    [t('receipt.fee'), formatMoney(tr.fee, tr.currency)],
    [t('receipt.total'), formatMoney(tr.total, tr.currency)],
    [t('receipt.reference'), tr.reference],
    ...(tr.providerReference ? ([[`${t('receipt.providerRef')} (${parties.providerName})`, tr.providerReference]] as [string, string][]) : []),
    [t('receipt.date'), `${formatDate(d, t)} ${d.getFullYear()}, ${formatTime(d)}`],
    ...(tr.note ? ([[t('receipt.note'), tr.note]] as [string, string][]) : []),
  ];
  // Print stylesheet: plain, black on white, tabular numbers. Not a styled "card".
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(t('receipt.title'))}</title>
<style>
body{font-family:Figtree,Helvetica,Arial,sans-serif;color:#17131C;margin:32px;font-size:14px}
h1{font-size:20px;margin:0 0 4px} .mark{display:inline-block;width:28px;height:28px;border-radius:7px;background:#4A1B4F;color:#fff;font-weight:700;text-align:center;line-height:28px;margin-right:8px;vertical-align:middle}
table{width:100%;border-collapse:collapse;margin-top:16px} td{padding:8px 0;border-bottom:1px solid #DDDAE1;vertical-align:top} td.v{text-align:right;font-weight:600;font-variant-numeric:tabular-nums}
.demo{border:2px dashed #855400;color:#855400;padding:8px;font-weight:700;text-align:center;margin-bottom:16px}
p.f{color:#5C5664;margin-top:24px;font-size:12px}
</style></head><body>
${IS_MOCK ? `<div class="demo">${esc(t('receipt.demo'))}</div>` : ''}
<h1><span class="mark">W</span>${esc(t('receipt.title'))}</h1>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="v">${esc(v)}</td></tr>`).join('')}</table>
<p class="f">${esc(t('receipt.footer'))}</p>
</body></html>`;
}

/** Creates a PDF and opens the share sheet. */
export async function shareReceipt(html: string, filenameRef: string): Promise<void> {
  if (Platform.OS === 'web') {
    // WEB PREVIEW ONLY: no file sharing in the browser; open the print dialog ("Save as PDF").
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: filenameRef, UTI: 'com.adobe.pdf' });
  }
}
