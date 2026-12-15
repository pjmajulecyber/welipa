import type { Account, Capability, Provider, ProviderCapabilities } from '@/api/schemas';

/**
 * Capability gating. An action is offered only when the account has the capability.
 * When it doesn't, `capabilityGap` says why in a way the UI can explain in one line.
 */

export type GapReason =
  | 'PROVIDER_UNSUPPORTED' // the provider doesn't offer it at all
  | 'NEEDS_VERIFICATION' // confirm ownership first
  | 'NEEDS_PERMISSION' // the customer didn't grant the permission
  | 'NOT_TRANSACTION_ENABLED' // verified but sending isn't set up
  | 'PROVIDER_UNAVAILABLE'; // provider down right now

export const SEND_CAPABILITIES: Capability[] = ['WALLET_TO_WALLET', 'WALLET_TO_BANK', 'BANK_TO_WALLET', 'BANK_TO_BANK'];

export function hasCapability(account: Account, cap: Capability): boolean {
  return account.capabilities.includes(cap);
}

export function canSend(account: Account): boolean {
  return account.accessLevel === 'TRANSACTION_ENABLED' && SEND_CAPABILITIES.some((c) => account.capabilities.includes(c));
}

const PERMISSION_FOR: Partial<Record<Capability, Account['permissions'][number]>> = {
  BALANCE_INQUIRY: 'VIEW_BALANCE',
  TRANSACTION_HISTORY: 'VIEW_TRANSACTIONS',
  WALLET_TO_WALLET: 'INITIATE_PAYMENTS',
  WALLET_TO_BANK: 'INITIATE_PAYMENTS',
  BANK_TO_WALLET: 'INITIATE_PAYMENTS',
  BANK_TO_BANK: 'INITIATE_PAYMENTS',
};

/** Returns null when the capability is available, otherwise the reason it isn't. */
export function capabilityGap(
  account: Account,
  cap: Capability,
  providerCaps?: ProviderCapabilities | null,
  provider?: Provider | null,
): GapReason | null {
  if (account.capabilities.includes(cap)) {
    return provider && !provider.available ? 'PROVIDER_UNAVAILABLE' : null;
  }
  if (providerCaps && !providerCaps.capabilities.includes(cap)) return 'PROVIDER_UNSUPPORTED';
  if (account.accessLevel === 'CONNECTED') return 'NEEDS_VERIFICATION';
  const perm = PERMISSION_FOR[cap];
  if (perm && !account.permissions.includes(perm)) return 'NEEDS_PERMISSION';
  if (SEND_CAPABILITIES.includes(cap) && account.accessLevel !== 'TRANSACTION_ENABLED') return 'NOT_TRANSACTION_ENABLED';
  return 'PROVIDER_UNSUPPORTED';
}

/** Reason a send capability is missing, considering all four send types. */
export function sendGap(account: Account, providerCaps?: ProviderCapabilities | null, provider?: Provider | null): GapReason | null {
  if (canSend(account)) return provider && !provider.available ? 'PROVIDER_UNAVAILABLE' : null;
  const gaps = SEND_CAPABILITIES.map((c) => capabilityGap(account, c, providerCaps, provider));
  const order: GapReason[] = ['NEEDS_VERIFICATION', 'NEEDS_PERMISSION', 'NOT_TRANSACTION_ENABLED', 'PROVIDER_UNAVAILABLE', 'PROVIDER_UNSUPPORTED'];
  return order.find((r) => gaps.includes(r)) ?? 'PROVIDER_UNSUPPORTED';
}

/** True if the source provider has an enabled corridor to the destination provider. */
export function corridorOpen(sourceCaps: ProviderCapabilities | undefined | null, destinationProviderId: string): boolean {
  return !!sourceCaps && sourceCaps.sendDestinations.includes(destinationProviderId);
}
