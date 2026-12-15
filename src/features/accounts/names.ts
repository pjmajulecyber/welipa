import type { Account, Provider } from '@/api/schemas';
import { noBreak } from '@/lib/text';

export function providerName(provider?: Provider | null, fallback = ''): string {
  return noBreak(provider?.name ?? fallback);
}

/** Primary display name: alias, else provider name. */
export function accountName(account: Account, provider?: Provider | null): string {
  return account.alias ?? providerName(provider, account.providerId);
}

/** "CRDB Bank •••• 4821" */
export function accountLongName(account: Account, provider?: Provider | null): string {
  return `${providerName(provider, account.providerId)} ${account.maskedIdentifier}`;
}
