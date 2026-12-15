import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { useApi } from '@/api/ApiProvider';
import type { Account, Balance, ConnectAccountRequest, Permission, Provider, ProviderCapabilities, VerifyAccountRequest } from '@/api/schemas';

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

export function useAccount(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.account(id),
    queryFn: () => api.getAccount(id),
    initialData: () => qc.getQueryData<Account[]>(qk.accounts)?.find((a) => a.id === id),
  });
}

export function useBalance(account: Account | undefined) {
  const api = useApi();
  const qc = useQueryClient();
  const id = account?.id ?? '';
  const q = useQuery({ queryKey: qk.balance(id), queryFn: () => api.getBalance(id), enabled: !!account, staleTime: 60_000, retry: 1 });
  const refresh = useMutation({
    mutationFn: () => api.getBalance(id, { refresh: true }),
    onSuccess: (b) => qc.setQueryData(qk.balance(id), b),
  });
  return { q, refresh };
}

export function useAccountTransactions(account: Account | undefined, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: qk.accountTx(account?.id ?? ''),
    queryFn: () => api.listAccountTransactions(account?.id ?? ''),
    enabled: !!account && enabled,
    retry: 1,
  });
}

export function useConnectionMethods(providerId: string | null) {
  const api = useApi();
  return useQuery({ queryKey: qk.connectionMethods(providerId ?? ''), queryFn: () => api.getConnectionMethods(providerId ?? ''), enabled: !!providerId, staleTime: 10 * 60_000 });
}

function useAccountMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result) => {
      if (result && typeof result === 'object' && 'id' in result && 'providerId' in result) {
        qc.setQueryData(qk.account((result as unknown as Account).id), result);
      }
      await qc.invalidateQueries({ queryKey: qk.accounts });
    },
  });
}

export function useConnectAccount() {
  const api = useApi();
  return useAccountMutation((req: ConnectAccountRequest) => api.connectAccount(req));
}
export function useVerifyAccount() {
  const api = useApi();
  return useAccountMutation(({ accountId, ...req }: VerifyAccountRequest & { accountId: string }) => api.verifyAccount(accountId, req));
}
export function useStartVerification() {
  const api = useApi();
  return useMutation({ mutationFn: (accountId: string) => api.startAccountVerification(accountId) });
}
export function useSetAlias() {
  const api = useApi();
  return useAccountMutation(({ id, alias }: { id: string; alias: string | null }) => api.setAccountAlias(id, alias));
}
export function useSetDefault() {
  const api = useApi();
  return useAccountMutation((id: string) => api.setDefaultAccount(id));
}
export function useDisconnect() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.disconnectAccount(id),
    onSuccess: async (_r, id) => {
      qc.removeQueries({ queryKey: qk.account(id) });
      await qc.invalidateQueries({ queryKey: qk.accounts });
    },
  });
}
export function useConsent(id: string) {
  const api = useApi();
  return useQuery({ queryKey: ['accounts', id, 'consent'], queryFn: () => api.getConsent(id) });
}
export function useUpdateConsent() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: Permission[] }) => api.updateConsent(id, permissions),
    onSuccess: async (c) => {
      qc.setQueryData(['accounts', c.accountId, 'consent'], c);
      await qc.invalidateQueries({ queryKey: qk.accounts });
      await qc.invalidateQueries({ queryKey: qk.account(c.accountId) });
      await qc.invalidateQueries({ queryKey: qk.balance(c.accountId) });
    },
  });
}
