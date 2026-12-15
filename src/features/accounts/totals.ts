import type { Balance } from '@/api/schemas';
import { Decimal, sum } from '@/lib/money';

export type CurrencyTotal = {
  currency: string;
  total: Decimal;
  /** Accounts whose balance is included in the total. */
  included: number;
  /** All accounts in this currency. */
  accounts: number;
  /** Oldest observation time among the included balances. */
  oldestAsOf: string | null;
};

export type BalanceSlot = { accountId: string; currency: string; balance: Balance | undefined };

/**
 * One subtotal per currency. Different currencies are never added together.
 * Only AVAILABLE balances are summed; others are counted as missing.
 */
export function totalsByCurrency(slots: BalanceSlot[]): CurrencyTotal[] {
  const groups = new Map<string, BalanceSlot[]>();
  for (const s of slots) {
    const list = groups.get(s.currency) ?? [];
    list.push(s);
    groups.set(s.currency, list);
  }
  const out: CurrencyTotal[] = [];
  for (const [currency, list] of groups) {
    const available = list.flatMap((s) => (s.balance?.status === 'AVAILABLE' ? [s.balance] : []));
    if (available.length === 0) continue;
    const oldest = available.reduce<string | null>((acc, b) => (acc === null || b.asOf < acc ? b.asOf : acc), null);
    out.push({ currency, total: sum(available.map((b) => b.available)), included: available.length, accounts: list.length, oldestAsOf: oldest });
  }
  // TZS first (home market), then alphabetical.
  return out.sort((a, b) => (a.currency === 'TZS' ? -1 : b.currency === 'TZS' ? 1 : a.currency.localeCompare(b.currency)));
}
