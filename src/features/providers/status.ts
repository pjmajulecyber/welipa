import type { Provider } from '@/api/schemas';

import type { DirectoryProvider } from './types';

/**
 * What a customer sees about a provider while discovering it. Kept apart from account status
 * (Connected / Verified / Can send live on the account) and from capabilities.
 *
 *  - AVAILABLE_IN_DEMO      the mock backend can connect it (demo builds only)
 *  - CONNECTION_SUPPORTED   the real backend can connect it
 *  - CONNECTED              the customer already has an account with it (can still add another)
 *  - TEMPORARILY_UNAVAILABLE backend knows it but it isn't responding
 *  - COMING_SOON            in the directory only; cannot be connected yet
 *
 * A provider is never "transaction-enabled" because of the directory: sending is decided per account
 * by capabilities from the backend.
 */
export type DiscoveryStatus = 'AVAILABLE_IN_DEMO' | 'CONNECTION_SUPPORTED' | 'CONNECTED' | 'TEMPORARILY_UNAVAILABLE' | 'COMING_SOON';

export function discoveryStatus(entry: DirectoryProvider, backend: Provider | undefined, connected: boolean, isMock: boolean): DiscoveryStatus {
  if (!backend) return 'COMING_SOON';
  if (!backend.available) return 'TEMPORARILY_UNAVAILABLE';
  if (connected) return 'CONNECTED';
  return isMock ? 'AVAILABLE_IN_DEMO' : 'CONNECTION_SUPPORTED';
}

export const canConnect = (s: DiscoveryStatus) => s === 'AVAILABLE_IN_DEMO' || s === 'CONNECTION_SUPPORTED' || s === 'CONNECTED';

/**
 * Directory entries plus anything the backend can connect that the directory doesn't know yet, so a
 * backend provider is never hidden from customers.
 */
export function withBackendProviders(directory: DirectoryProvider[], backend: Provider[]): DirectoryProvider[] {
  const known = new Set(directory.map((p) => p.id));
  const extra = backend
    .filter((b) => !known.has(b.id))
    .map<DirectoryProvider>((b) => ({
      id: b.id,
      officialName: b.name,
      displayName: b.name,
      country: b.country,
      category: b.kind === 'BANK' ? 'BANK' : 'MOBILE_MONEY',
      providerType: b.kind === 'BANK' ? 'COMMERCIAL_BANK' : 'MOBILE_MONEY_WALLET',
      website: null,
      aliases: [b.shortName],
      availability: 'LISTED',
      verification: { status: 'AWAITING_CONFIRMATION', source: 'Offered by the Welipa backend', sourceUrl: null, verifiedOn: '' },
      currencies: [],
      capabilities: [],
      integration: 'CONNECTION_SUPPORTED',
    }));
  return extra.length ? [...directory, ...extra] : directory;
}
