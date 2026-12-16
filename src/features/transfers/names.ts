import type { Account, Provider, Transfer } from '@/api/schemas';

import { accountName, providerName } from '../accounts/names';

export function destinationName(transfer: Transfer, accounts: Map<string, Account>, providers: Map<string, Provider>): string {
  const d = transfer.destination;
  if (d.type === 'WALLET') return 'Welipa Wallet';
  if (d.accountId) {
    const acc = accounts.get(d.accountId);
    if (acc) return accountName(acc, providers.get(acc.providerId));
  }
  return d.name ?? `${providerName(providers.get(d.providerId))} ${d.maskedIdentifier}`.trim();
}
