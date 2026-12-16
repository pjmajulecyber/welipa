import { useMutation } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useApi } from '@/api/ApiProvider';
import { IS_MOCK } from '@/api/config';
import type { ProviderRequestInput } from '@/api/schemas';

import { useAccounts, useProviders } from '../accounts/hooks';
import { LISTED_PROVIDERS } from './registry';
import { discoveryStatus, withBackendProviders, type DiscoveryStatus } from './status';
import type { DirectoryProvider } from './types';

/**
 * The directory joined with what the backend can connect right now. Discovery never decides
 * connectivity: the backend's provider list and availability do.
 */
export function useDirectory() {
  const providers = useProviders();
  const accounts = useAccounts();
  const entries = useMemo(() => withBackendProviders(LISTED_PROVIDERS, providers.data ?? []), [providers.data]);
  const connected = useMemo(() => new Set((accounts.data ?? []).map((a) => a.providerId)), [accounts.data]);
  const statusOf = useCallback(
    (p: DirectoryProvider): DiscoveryStatus => discoveryStatus(p, providers.byId.get(p.id), connected.has(p.id), IS_MOCK),
    [providers.byId, connected],
  );
  return { entries, statusOf, isMock: IS_MOCK, isPending: providers.isPending, isError: providers.isError, refetch: providers.refetch };
}

export function useRequestProvider() {
  const api = useApi();
  return useMutation({ mutationFn: (req: ProviderRequestInput) => api.requestProvider(req) });
}
