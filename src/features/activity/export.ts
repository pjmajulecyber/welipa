import type { TFunction } from 'i18next';

import type { ApiClient } from '@/api/client';
import { IS_MOCK } from '@/api/config';
import type { Transfer, TransferFilter } from '@/api/schemas';
import { formatDate, formatTime } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { escapeHtml as esc, PRINT_CSS } from '@/lib/pdf';

import { statusLabelKey } from '../transfers/status';

/** Most rows an exported statement holds; past this the customer narrows the dates. */
export const EXPORT_LIMIT = 500;

/** Fetches every matching transfer (up to EXPORT_LIMIT) from the backend, page by page. */
export async function fetchForExport(api: ApiClient, filter: TransferFilter): Promise<{ items: Transfer[]; truncated: boolean }> {
  const items: Transfer[] = [];
  let cursor: string | undefined;
  do {
    const page = await api.listTransfers({ ...filter, limit: 100, ...(cursor ? { cursor } : {}) });
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && items.length < EXPORT_LIMIT);
  return { items: items.slice(0, EXPORT_LIMIT), truncated: !!cursor || items.length > EXPORT_LIMIT };
}

export type ExportRow = { tr: Transfer; title: string; method: string };

/**
 * Activity statement. Each row shows its own status: only SUCCESSFUL rows are money that moved.
 * Amounts are never added up across currencies (nor at all: the provider statements are the record).
 */
export function activityStatementHtml(rows: ExportRow[], meta: { filterLabel: string; periodLabel: string; truncated: boolean }, t: TFunction): string {
  const body = rows
    .map(({ tr, title, method }) => {
      const d = new Date(tr.createdAt);
      const amount = formatMoney(tr.direction === 'IN' ? tr.amount : `-${tr.total}`, tr.currency, { signed: tr.direction === 'IN' });
      return `<tr><td>${esc(`${formatDate(d, t)} ${d.getFullYear()}, ${formatTime(d)}`)}</td><td>${esc(title)}<br><span style="color:#5C5664">${esc(method)} · ${esc(tr.reference)}</span></td><td>${esc(t(statusLabelKey(tr.status).label))}</td><td class="v">${esc(amount)}</td></tr>`;
    })
    .join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(t('activity.export.title'))}</title><style>${PRINT_CSS}</style></head><body>
${IS_MOCK ? `<div class="demo">${esc(t('receipt.demo'))}</div>` : ''}
<h1><span class="mark">W</span>${esc(t('activity.export.title'))}</h1>
<p class="m">${esc(meta.filterLabel)} · ${esc(meta.periodLabel)}</p>
<p class="m">${esc(t('activity.export.generated', { date: `${formatDate(new Date(), t)} ${new Date().getFullYear()}` }))}</p>
<table><tr><th>${esc(t('wallet.pdfDate'))}</th><th>${esc(t('wallet.pdfDescription'))}</th><th>${esc(t('receipt.status'))}</th><th class="v">${esc(t('receipt.amount'))}</th></tr>${body}</table>
${meta.truncated ? `<p class="f">${esc(t('activity.export.truncated'))}</p>` : ''}
<p class="f">${esc(t('activity.export.footer'))}</p>
</body></html>`;
}
