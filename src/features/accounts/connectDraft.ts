import { create } from 'zustand';

import type { AccountVerification, Permission } from '@/api/schemas';

/**
 * In-progress "connect an account" flow. Memory only: it holds the account number or phone the
 * customer typed, which must never be persisted or logged.
 */
type ConnectDraft = {
  providerId: string | null;
  connectionMethodId: string | null;
  fields: Record<string, string>;
  permissions: Permission[];
  setProvider: (id: string) => void;
  setDetails: (methodId: string, fields: Record<string, string>, permissions: Permission[]) => void;
  setPermissions: (p: Permission[]) => void;
  reset: () => void;
};

const empty = { providerId: null, connectionMethodId: null, fields: {}, permissions: [] as Permission[] };

export const useConnectDraft = create<ConnectDraft>((set) => ({
  ...empty,
  setProvider: (providerId) => set({ ...empty, providerId }),
  setDetails: (connectionMethodId, fields, permissions) => set({ connectionMethodId, fields, permissions }),
  setPermissions: (permissions) => set({ permissions }),
  reset: () => set(empty),
}));

/** Pending ownership checks by account id (from connect, or started from the account screen). */
type VerificationStore = {
  byAccount: Record<string, AccountVerification>;
  put: (accountId: string, v: AccountVerification) => void;
  clear: (accountId: string) => void;
};

export const useVerifications = create<VerificationStore>((set) => ({
  byAccount: {},
  put: (accountId, v) => set((s) => ({ byAccount: { ...s.byAccount, [accountId]: v } })),
  clear: (accountId) =>
    set((s) => {
      const next = { ...s.byAccount };
      delete next[accountId];
      return { byAccount: next };
    }),
}));
