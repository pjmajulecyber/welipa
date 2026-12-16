import { useMemo } from 'react';

import type { Account, Card, Provider, SourceKind, Transfer, Wallet } from '@/api/schemas';

import { accountName, providerName } from '../accounts/names';
import { useAccounts, useProviders } from '../accounts/hooks';
import { useCards } from '../cards/hooks';
import { useWallet } from '../wallet/hooks';

export const WALLET_NAME = 'Welipa Wallet';

export function cardName(c: Pick<Card, 'brand' | 'last4'>): string {
  return `${c.brand === 'VISA' ? 'Visa' : 'Mastercard'} •••• ${c.last4}`;
}

export type SourceLookup = {
  accounts: Map<string, Account>;
  providers: Map<string, Provider>;
  cards: Map<string, Card>;
  wallet: Wallet | null | undefined;
};

/** Display name for whatever paid: an account, the wallet or a card. */
export function sourceName(t: Pick<Transfer, 'sourceKind' | 'sourceAccountId' | 'sourceProviderId'>, l: SourceLookup): string {
  if (t.sourceKind === 'WALLET') return WALLET_NAME;
  if (t.sourceKind === 'CARD') {
    const c = l.cards.get(t.sourceAccountId);
    return c ? cardName(c) : 'Card';
  }
  const a = l.accounts.get(t.sourceAccountId);
  return a ? accountName(a, l.providers.get(a.providerId)) : providerName(l.providers.get(t.sourceProviderId), t.sourceProviderId);
}

/** Name of the provider that asks the customer to approve (used in "Approve it with …"). */
export function approverName(t: Pick<Transfer, 'sourceKind' | 'sourceAccountId' | 'sourceProviderId'>, l: SourceLookup): string {
  if (t.sourceKind === 'WALLET') return 'Welipa';
  if (t.sourceKind === 'CARD') {
    const c = l.cards.get(t.sourceAccountId);
    return c?.issuerName ?? (c ? cardName(c) : 'your card issuer');
  }
  return providerName(l.providers.get(t.sourceProviderId), t.sourceProviderId);
}

export function useSourceLookup(): SourceLookup & { isPending: boolean } {
  const accounts = useAccounts();
  const providers = useProviders();
  const cards = useCards();
  const wallet = useWallet();
  return useMemo(
    () => ({
      accounts: new Map((accounts.data ?? []).map((a) => [a.id, a])),
      providers: providers.byId,
      cards: new Map((cards.data ?? []).map((c) => [c.id, c])),
      wallet: wallet.data,
      isPending: accounts.isPending,
    }),
    [accounts.data, accounts.isPending, providers.byId, cards.data, wallet.data],
  );
}

export type SourceKey = `${SourceKind}:${string}`;
export const sourceKey = (kind: SourceKind, id: string): SourceKey => `${kind}:${id}`;
export function parseSourceKey(key: string): { kind: SourceKind; id: string } | null {
  const i = key.indexOf(':');
  const kind = key.slice(0, i) as SourceKind;
  if (!['ACCOUNT', 'WALLET', 'CARD'].includes(kind)) return null;
  return { kind, id: key.slice(i + 1) };
}
