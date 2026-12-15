import type { TransferFilter } from '@/api/schemas';

export const qk = {
  me: ['me'] as const,
  providers: ['providers'] as const,
  providerCaps: (id: string) => ['providers', id, 'capabilities'] as const,
  connectionMethods: (id: string) => ['providers', id, 'connection-methods'] as const,
  accounts: ['accounts'] as const,
  account: (id: string) => ['accounts', id] as const,
  balance: (id: string) => ['accounts', id, 'balance'] as const,
  accountTx: (id: string) => ['accounts', id, 'transactions'] as const,
  transfers: (filter?: TransferFilter) => ['transfers', 'list', filter ?? {}] as const,
  transfersAll: ['transfers'] as const,
  transfer: (id: string) => ['transfers', 'detail', id] as const,
  notifications: ['notifications'] as const,
  kyc: ['kyc'] as const,
};
