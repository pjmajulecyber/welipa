import type { Account, ProviderCapabilities } from '@/api/schemas';

import { canSend, capabilityGap, corridorOpen, sendGap } from '../capabilities';
import { totalsByCurrency } from '../totals';

const base: Account = {
  id: 'a',
  providerId: 'mpesa-tz',
  alias: null,
  maskedIdentifier: '•••• 1234',
  holderName: null,
  currency: 'TZS',
  accessLevel: 'TRANSACTION_ENABLED',
  capabilities: ['BALANCE_INQUIRY', 'WALLET_TO_BANK'],
  permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'INITIATE_PAYMENTS'],
  consentExpiresAt: null,
  isDefault: false,
  connectedAt: '2026-01-01T00:00:00.000Z',
};
const caps = (c: ProviderCapabilities['capabilities'], dest: string[] = []): ProviderCapabilities => ({
  providerId: 'p',
  capabilities: c,
  sendDestinations: dest,
  limits: [],
  authorizationMethod: 'USSD_PUSH',
});

describe('capability gating', () => {
  it('offers what the account has', () => {
    expect(capabilityGap(base, 'BALANCE_INQUIRY')).toBeNull();
    expect(canSend(base)).toBe(true);
  });
  it('explains when the provider does not support it', () => {
    const acc = { ...base, capabilities: [] };
    expect(capabilityGap(acc, 'BALANCE_INQUIRY', caps(['ACCOUNT_VERIFY']))).toBe('PROVIDER_UNSUPPORTED');
  });
  it('asks for verification when only connected', () => {
    const acc: Account = { ...base, accessLevel: 'CONNECTED', capabilities: [] };
    expect(capabilityGap(acc, 'BALANCE_INQUIRY', caps(['BALANCE_INQUIRY']))).toBe('NEEDS_VERIFICATION');
    expect(sendGap(acc, caps(['WALLET_TO_BANK']))).toBe('NEEDS_VERIFICATION');
    expect(canSend(acc)).toBe(false);
  });
  it('explains a missing permission', () => {
    const acc: Account = { ...base, accessLevel: 'VERIFIED', capabilities: [], permissions: ['VIEW_ACCOUNT_DETAILS'] };
    expect(capabilityGap(acc, 'BALANCE_INQUIRY', caps(['BALANCE_INQUIRY']))).toBe('NEEDS_PERMISSION');
  });
  it('verified accounts without transaction access cannot send', () => {
    const acc: Account = { ...base, accessLevel: 'VERIFIED' };
    expect(canSend(acc)).toBe(false);
  });
  it('flags provider outages even when capable', () => {
    expect(capabilityGap(base, 'BALANCE_INQUIRY', null, { id: 'p', name: 'P', shortName: 'P', kind: 'MOBILE_MONEY', country: 'TZ', logoUrl: null, available: false })).toBe(
      'PROVIDER_UNAVAILABLE',
    );
  });
  it('checks corridors', () => {
    expect(corridorOpen(caps([], ['crdb-tz']), 'crdb-tz')).toBe(true);
    expect(corridorOpen(caps([], ['crdb-tz']), 'nmb-tz')).toBe(false);
    expect(corridorOpen(undefined, 'crdb-tz')).toBe(false);
  });
});

describe('totalsByCurrency', () => {
  const now = '2026-12-15T10:00:00.000Z';
  it('never adds different currencies together', () => {
    const totals = totalsByCurrency([
      { accountId: '1', currency: 'TZS', balance: { status: 'AVAILABLE', accountId: '1', currency: 'TZS', available: '1000', asOf: now } },
      { accountId: '2', currency: 'USD', balance: { status: 'AVAILABLE', accountId: '2', currency: 'USD', available: '10.50', asOf: now } },
      { accountId: '3', currency: 'TZS', balance: { status: 'AVAILABLE', accountId: '3', currency: 'TZS', available: '2500', asOf: '2026-12-15T08:00:00.000Z' } },
    ]);
    expect(totals.map((t) => [t.currency, t.total.toString(), t.included, t.accounts])).toEqual([
      ['TZS', '3500', 2, 2],
      ['USD', '10.5', 1, 1],
    ]);
    expect(totals[0]?.oldestAsOf).toBe('2026-12-15T08:00:00.000Z');
  });
  it('counts unavailable and unsupported balances as not included', () => {
    const totals = totalsByCurrency([
      { accountId: '1', currency: 'TZS', balance: { status: 'AVAILABLE', accountId: '1', currency: 'TZS', available: '1000', asOf: now } },
      { accountId: '2', currency: 'TZS', balance: { status: 'UNSUPPORTED', accountId: '2', currency: 'TZS' } },
      { accountId: '3', currency: 'TZS', balance: { status: 'UNAVAILABLE', accountId: '3', currency: 'TZS', lastKnown: { available: '9999', asOf: now }, reason: null } },
      { accountId: '4', currency: 'TZS', balance: undefined },
    ]);
    expect(totals).toHaveLength(1);
    expect(totals[0]?.total.toString()).toBe('1000');
    expect(totals[0]?.included).toBe(1);
    expect(totals[0]?.accounts).toBe(4);
  });
  it('omits a currency with no available balance rather than showing 0', () => {
    const totals = totalsByCurrency([{ accountId: '1', currency: 'USD', balance: { status: 'UNSUPPORTED', accountId: '1', currency: 'USD' } }]);
    expect(totals).toEqual([]);
  });
});
