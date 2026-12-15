/**
 * DEMO FIXTURES.
 *
 * The providers below are real Tanzanian brands, but every capability, limit, fee, connection
 * method and corridor here is INVENTED for this demo. No integration with any of these providers
 * has been confirmed. Do not read anything here as a statement of what a provider supports.
 */
import type {
  AccountTransaction,
  Capability,
  ConnectionMethod,
  Provider,
  ProviderCapabilities,
} from '../schemas';

export const MOCK_OTP = '123456';

export const PROVIDERS: Provider[] = [
  { id: 'mpesa-tz', name: 'M-Pesa', shortName: 'M-Pesa', kind: 'MOBILE_MONEY', country: 'TZ', logoUrl: null, available: true },
  { id: 'airtel-tz', name: 'Airtel Money', shortName: 'Airtel', kind: 'MOBILE_MONEY', country: 'TZ', logoUrl: null, available: true },
  { id: 'mixx-tz', name: 'Mixx by Yas', shortName: 'Mixx', kind: 'MOBILE_MONEY', country: 'TZ', logoUrl: null, available: true },
  { id: 'crdb-tz', name: 'CRDB Bank', shortName: 'CRDB', kind: 'BANK', country: 'TZ', logoUrl: null, available: true },
  { id: 'nmb-tz', name: 'NMB Bank', shortName: 'NMB', kind: 'BANK', country: 'TZ', logoUrl: null, available: true },
];

/** Invented capability sets, deliberately different so gating is visible in the UI. */
export const PROVIDER_CAPABILITIES: Record<string, Capability[]> = {
  'mpesa-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'WALLET_TO_WALLET', 'WALLET_TO_BANK', 'PAYMENT_STATUS', 'REFUND'],
  'airtel-tz': ['ACCOUNT_VERIFY', 'WALLET_TO_WALLET', 'PAYMENT_STATUS'],
  'mixx-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY'],
  'crdb-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'BANK_TO_WALLET', 'BANK_TO_BANK', 'PAYMENT_STATUS'],
  'nmb-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY'],
};

/** The only enabled corridor in the demo: M-Pesa → CRDB Bank. */
export const CORRIDORS: Record<string, string[]> = {
  'mpesa-tz': ['crdb-tz'],
};

export function providerCapabilities(providerId: string): ProviderCapabilities {
  const caps = PROVIDER_CAPABILITIES[providerId] ?? [];
  return {
    providerId,
    capabilities: caps,
    sendDestinations: CORRIDORS[providerId] ?? [],
    limits: [{ currency: 'TZS', min: '1000', max: '3000000', dailyMax: '5000000' }],
    authorizationMethod: providerId === 'mpesa-tz' || providerId === 'airtel-tz' ? 'USSD_PUSH' : providerId.includes('crdb') || providerId.includes('nmb') ? 'BANK_OTP' : 'APP_PROMPT',
  };
}

const READ_PERMS = ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS'] as const;

export const CONNECTION_METHODS: Record<string, ConnectionMethod[]> = {
  'mpesa-tz': [
    { id: 'mpesa-otp', type: 'PHONE_OTP', fields: [{ key: 'phone', kind: 'PHONE', labelKey: 'connect.field.phone' }], permissions: [...READ_PERMS, 'INITIATE_PAYMENTS'], consentValidityDays: 180 },
  ],
  'airtel-tz': [
    { id: 'airtel-otp', type: 'PHONE_OTP', fields: [{ key: 'phone', kind: 'PHONE', labelKey: 'connect.field.phone' }], permissions: ['VIEW_ACCOUNT_DETAILS', 'INITIATE_PAYMENTS'], consentValidityDays: 180 },
  ],
  'mixx-tz': [
    { id: 'mixx-otp', type: 'PHONE_OTP', fields: [{ key: 'phone', kind: 'PHONE', labelKey: 'connect.field.phone' }], permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE'], consentValidityDays: 90 },
  ],
  'crdb-tz': [
    { id: 'crdb-otp', type: 'BANK_OTP', fields: [{ key: 'accountNumber', kind: 'ACCOUNT_NUMBER', labelKey: 'connect.field.accountNumber', minLength: 10, maxLength: 16 }], permissions: [...READ_PERMS, 'INITIATE_PAYMENTS'], consentValidityDays: 90 },
  ],
  'nmb-tz': [
    { id: 'nmb-otp', type: 'BANK_OTP', fields: [{ key: 'accountNumber', kind: 'ACCOUNT_NUMBER', labelKey: 'connect.field.accountNumber', minLength: 10, maxLength: 14 }], permissions: [...READ_PERMS], consentValidityDays: 90 },
  ],
};

/** Invented M-Pesa → CRDB fee table (TZS). */
export function corridorFee(amount: number): number {
  if (amount <= 10_000) return 500;
  if (amount <= 50_000) return 1_000;
  if (amount <= 200_000) return 2_500;
  if (amount <= 1_000_000) return 4_000;
  return 6_000;
}

const RECIPIENT_NAMES = ['Juma Mwakyusa', 'Neema Kimaro', 'Baraka Massawe', 'Rehema Said', 'Daudi Mollel'];

/** Destination name lookup. Identifiers ending in 0000 simulate "name could not be confirmed". */
export function lookupName(identifier: string): string | null {
  if (identifier.endsWith('0000')) return null;
  const digits = identifier.replace(/\D/g, '');
  const n = digits.split('').reduce((a, c) => a + Number(c), 0);
  return RECIPIENT_NAMES[n % RECIPIENT_NAMES.length] ?? null;
}

/** Identifiers ending in 9999 simulate "destination does not exist". */
export function destinationExists(identifier: string): boolean {
  return !identifier.endsWith('9999');
}

export function seedAccountTransactions(accountId: string, currency: string, now: number): AccountTransaction[] {
  const day = 86_400_000;
  const rows: [number, 'IN' | 'OUT', string, string, string | null][] = [
    [0.1, 'OUT', '15000', 'LUKU electricity', 'TANESCO'],
    [0.6, 'IN', '120000', 'Received', 'Neema Kimaro'],
    [1.2, 'OUT', '50000', 'Transfer to bank', 'CRDB Bank'],
    [2.4, 'OUT', '8500', 'Airtime', null],
    [3.1, 'IN', '300000', 'Salary', 'Upendo Traders Ltd'],
    [4.7, 'OUT', '22000', 'Merchant payment', 'Shoppers Plaza'],
    [6.2, 'OUT', '5000', 'Water bill', 'DAWASA'],
  ];
  return rows.map(([d, direction, amount, description, counterparty], i) => ({
    id: `${accountId}-tx-${i}`,
    accountId,
    direction,
    amount: currency === 'USD' ? String(Number(amount) / 2500) : amount,
    currency,
    description,
    counterparty,
    postedAt: new Date(now - d * day).toISOString(),
    providerReference: `P${(now / 1000 + i).toFixed(0).slice(-8)}`,
  }));
}
