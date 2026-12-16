import type { TFunction } from 'i18next';

import { IS_MOCK } from '@/api/config';
import type { WalletStatement } from '@/api/schemas';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { escapeHtml as esc, PRINT_CSS } from '@/lib/pdf';

const day = (iso: string, t: TFunction) => {
  const d = new Date(iso);
  return `${formatDate(d, t)} ${d.getFullYear()}`;
};

/** Statement HTML from the backend's statement. Posted entries only; the app adds nothing up. */
export function statementHtml(s: WalletStatement, t: TFunction): string {
  const fmt = (v: string) => formatMoney(v, s.currency);
  const rows = s.entries
    .map(
      (e) =>
        `<tr><td>${esc(day(e.createdAt, t))}</td><td>${esc(e.description)}${e.counterparty ? `<br><span style="color:#5C5664">${esc(e.counterparty)}</span>` : ''}</td><td class="v">${e.direction === 'IN' ? esc(fmt(e.amount)) : ''}</td><td class="v">${e.direction === 'OUT' ? esc(fmt(e.amount)) : ''}</td></tr>`,
    )
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(t('wallet.pdfTitle'))}</title><style>${PRINT_CSS}</style></head><body>
${IS_MOCK ? `<div class="demo">${esc(t('wallet.pdfDemo'))}</div>` : ''}
<h1><span class="mark">W</span>${esc(t('wallet.pdfTitle'))}</h1>
${s.holderName ? `<p class="m">${esc(t('wallet.pdfHolder'))}: ${esc(s.holderName)}</p>` : ''}
<p class="m">${esc(t('wallet.pdfWallet'))}: ${esc(s.walletId)} · ${esc(s.currency)}</p>
<p class="m">${esc(t('wallet.pdfPeriod'))}: ${esc(day(s.from, t))} – ${esc(day(s.to, t))}</p>
<table><tr><td>${esc(t('wallet.opening'))}</td><td class="v">${esc(fmt(s.opening))}</td></tr><tr><td>${esc(t('wallet.closing'))}</td><td class="v">${esc(fmt(s.closing))}</td></tr></table>
<table><tr><th>${esc(t('wallet.pdfDate'))}</th><th>${esc(t('wallet.pdfDescription'))}</th><th class="v">${esc(t('wallet.pdfIn'))}</th><th class="v">${esc(t('wallet.pdfOut'))}</th></tr>${rows}</table>
<p class="f">${esc(t('wallet.pdfFooter', { issuer: s.issuer }))}</p>
</body></html>`;
}
