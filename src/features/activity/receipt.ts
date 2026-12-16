import type { TFunction } from 'i18next';

import { IS_MOCK } from '@/api/config';
import type { Transfer } from '@/api/schemas';
import { formatDate, formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { escapeHtml as esc, PRINT_CSS, sharePdf } from '@/lib/pdf';

import { presentStatus } from '../transfers/status';

export type ReceiptParties = { from: string; to: string; providerName: string; walletIssuer?: string | null };

/** Which footer is true for this payment: only wallet payments involve money held for the customer. */
function receiptFooter(tr: Transfer, parties: ReceiptParties, t: TFunction): string {
  const walletInvolved = tr.sourceKind === 'WALLET' || tr.kind === 'WALLET_TOP_UP';
  if (walletInvolved) return t('receipt.footerWallet', { issuer: parties.walletIssuer ?? t('receipt.issuerFallback') });
  if (tr.sourceKind === 'CARD') return t('receipt.footerCard');
  if (tr.kind === 'MERCHANT_PAYMENT') return t('receipt.footerMerchant');
  return t('receipt.footer');
}

/** Receipt HTML. Only for SUCCESSFUL transfers: a receipt is a claim that money arrived. */
export function receiptHtml(tr: Transfer, parties: ReceiptParties, t: TFunction): string {
  if (!presentStatus(tr.status).moneyArrived) throw new Error('Receipt only for completed transfers');
  const d = new Date(tr.updatedAt);
  const rows: [string, string][] = [
    [t('receipt.status'), t('receipt.completed')],
    [t('receipt.type'), t(`activity.kind.${tr.kind}`)],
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
<style>${PRINT_CSS}</style></head><body>
${IS_MOCK ? `<div class="demo">${esc(t('receipt.demo'))}</div>` : ''}
<h1><span class="mark">W</span>${esc(t('receipt.title'))}</h1>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="v">${esc(v)}</td></tr>`).join('')}</table>
<p class="f">${esc(receiptFooter(tr, parties, t))}</p>
</body></html>`;
}

/** Creates a PDF and opens the share sheet. */
export const shareReceipt = sharePdf;
