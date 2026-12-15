import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useApi } from '@/api/ApiProvider';
import type { Account, Balance, Provider, ProviderCapabilities } from '@/api/schemas';

import { qk } from '../queryKeys';
import { totalsByCurrency } from './totals';

export function useProviders() {
  const api = useApi();
  const q = useQuery({ queryKey: qk.providers, queryFn: () => api.listProviders(), staleTime: 10 * 60_000 });
  const byId = useMemo(() => new Map<string, Provider>((q.data ?? []).map((p) => [p.id, p])), [q.data]);
  return { ...q, byId };
}

export function useProviderCapabilities(providerIds: string[]) {
  const api = useApi();
  const unique = Array.from(new Set(providerIds));
  const results = useQueries({
    queries: unique.map((id) => ({ queryKey: qk.providerCaps(id), queryFn: () => api.getProviderCapabilities(id), staleTime: 10 * 60_000 })),
  });
  const byId = new Map<string, ProviderCapabilities>();
  results.forEach((r, i) => {
    const id = unique[i];
    if (r.data && id) byId.set(id, r.data);
  });
  return byId;
}

export function useAccounts() {
  const api = useApi();
  return useQuery({ queryKey: qk.accounts, queryFn: () => api.listAccounts() });
}

export type BalanceState = {
  account: Account;
  balance: Balance | undefined;
  isLoading: boolean;
  isError: boolean;
  isRefreshing: boolean;
};

/**
 * Balances for each account, fetched independently so one provider failing never blanks the rest.
 * `refreshAll` asks every provider for a fresh observation.
 */
export function useBalances(accounts: Account[] | undefined) {
  const api = useApi();
  const qc = useQueryClient();
  const list = useMemo(() => accounts ?? [], [accounts]);
  const results = useQueries({
    queries: list.map((a) => ({
      queryKey: qk.balance(a.id),
      queryFn: () => api.getBalance(a.id),
      staleTime: 60_000,
      retry: 1,
    })),
  });

  const states: BalanceState[] = list.map((account, i) => {
    const r = results[i];
    return {
      account,
      balance: r?.data,
      isLoading: !!r?.isPending,
      isError: !!r?.isError,
      isRefreshing: !!r?.isFetching && !r?.isPending,
    };
  });

  const totals = totalsByCurrency(states.map((s) => ({ accountId: s.account.id, currency: s.account.currency, balance: s.balance })));

  const refreshAll = useCallback(async () => {
    await Promise.allSettled(
      list.map(async (a) => {
        const b = await api.getBalance(a.id, { refresh: true });
        qc.setQueryData(qk.balance(a.id), b);
      }),
    );
    await qc.invalidateQueries({ queryKey: qk.accounts, exact: true });
  }, [api, qc, list]);

  const anyError = states.some((s) => s.isError);
  return { states, totals, refreshAll, anyError };
}
