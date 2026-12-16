import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';

import { useApi } from '@/api/ApiProvider';
import type { StatementRequest } from '@/api/schemas';

import { qk } from '../queryKeys';

/** The Welipa Wallet as the backend reports it. `data === null` means the wallet isn't offered. */
export function useWallet() {
  const api = useApi();
  return useQuery({ queryKey: qk.wallet, queryFn: () => api.getWallet(), staleTime: 30_000 });
}

export function useWalletEntries(currency: string | undefined) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: qk.walletEntries(currency ?? ''),
    enabled: !!currency,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.listWalletEntries(currency as string, pageParam),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useWalletLimits(enabled = true) {
  const api = useApi();
  return useQuery({ queryKey: qk.walletLimits, queryFn: () => api.getWalletLimits(), enabled });
}

export function useWalletStatement() {
  const api = useApi();
  return useMutation({ mutationFn: (req: StatementRequest) => api.createWalletStatement(req) });
}

/** Accounts and cards that can top up the wallet in this currency (the backend decides). */
export function useWalletFundingOptions(currency: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['walletFunding', currency],
    enabled: !!currency,
    queryFn: () => api.getSourceOptions({ type: 'WALLET', currency: currency as string }),
  });
}

/** Own accounts the wallet can pay out to in this currency (the backend decides). */
export function useWalletPayoutAccounts(currency: string | undefined) {
  const api = useApi();
  return useQuery({ queryKey: ['walletPayout', currency], enabled: !!currency, queryFn: () => api.getWalletPayoutAccounts(currency as string) });
}
