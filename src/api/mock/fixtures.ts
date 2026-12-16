/**
 * DEMO FIXTURES.
 *
 * The providers below are real Tanzanian and Kenyan brands, but every capability, limit, fee,
 * connection method and corridor here is INVENTED for this demo. Merchants, Welipa users and cards
 * are fictional. No integration with any of these providers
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
  { id: 'mpesa-ke', name: 'M-PESA', shortName: 'M-PESA', kind: 'MOBILE_MONEY', country: 'KE', logoUrl: null, available: true },
  { id: 'airtel-ke', name: 'Airtel Money', shortName: 'Airtel', kind: 'MOBILE_MONEY', country: 'KE', logoUrl: null, available: true },
  { id: 'kcb-ke', name: 'KCB Bank', shortName: 'KCB', kind: 'BANK', country: 'KE', logoUrl: null, available: true },
  { id: 'equity-ke', name: 'Equity Bank', shortName: 'Equity', kind: 'BANK', country: 'KE', logoUrl: null, available: true },
];

/** Invented capability sets, deliberately different so gating is visible in the UI. */
export const PROVIDER_CAPABILITIES: Record<string, Capability[]> = {
  'mpesa-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'WALLET_TO_WALLET', 'WALLET_TO_BANK', 'PAYMENT_STATUS', 'REFUND'],
  'airtel-tz': ['ACCOUNT_VERIFY', 'WALLET_TO_WALLET', 'PAYMENT_STATUS'],
  'mixx-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY'],
  'crdb-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'BANK_TO_WALLET', 'BANK_TO_BANK', 'PAYMENT_STATUS'],
  'nmb-tz': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY'],
  'mpesa-ke': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'WALLET_TO_WALLET', 'WALLET_TO_BANK', 'PAYMENT_STATUS', 'REFUND'],
  'airtel-ke': ['ACCOUNT_VERIFY', 'WALLET_TO_WALLET', 'PAYMENT_STATUS'],
  'kcb-ke': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'BANK_TO_WALLET', 'BANK_TO_BANK', 'PAYMENT_STATUS'],
  'equity-ke': ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY'],
};

/** The only enabled corridor in the demo: M-Pesa → CRDB Bank. */
export const CORRIDORS: Record<string, string[]> = {
  'mpesa-tz': ['crdb-tz'],
  'mpesa-ke': ['mpesa-ke', 'airtel-ke', 'kcb-ke', 'equity-ke'],
  'kcb-ke': ['mpesa-ke', 'kcb-ke', 'equity-ke'],
};

/** Providers that can fund the Welipa Wallet / pay Welipa users (invented). */
export const WALLET_FUNDING = new Set(['mpesa-tz', 'mpesa-ke', 'airtel-ke', 'kcb-ke']);
/** Providers the Welipa Wallet can pay out to (invented). */
export const WALLET_PAYOUT = new Set(['mpesa-tz', 'crdb-tz', 'mpesa-ke', 'airtel-ke', 'kcb-ke', 'equity-ke']);

const COUNTRY_CURRENCY: Record<string, string> = { TZ: 'TZS', KE: 'KES', UG: 'UGX' };
export const currencyOf = (providerId: string) => COUNTRY_CURRENCY[PROVIDERS.find((p) => p.id === providerId)?.country ?? 'TZ'] ?? 'TZS';

export function providerCapabilities(providerId: string): ProviderCapabilities {
  const caps = PROVIDER_CAPABILITIES[providerId] ?? [];
  return {
    providerId,
    capabilities: caps,
    sendDestinations: CORRIDORS[providerId] ?? [],
    limits: [currencyOf(providerId) === 'KES' ? { currency: 'KES', min: '10', max: '250000', dailyMax: '500000' } : { currency: 'TZS', min: '1000', max: '3000000', dailyMax: '5000000' }],
    authorizationMethod: /^(mpesa|airtel)-/.test(providerId) ? 'USSD_PUSH' : /^(crdb|nmb|kcb|equity)-/.test(providerId) ? 'BANK_OTP' : 'APP_PROMPT',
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
  'mpesa-ke': [
    { id: 'mpesa-ke-otp', type: 'PHONE_OTP', fields: [{ key: 'phone', kind: 'PHONE', labelKey: 'connect.field.phone' }], permissions: [...READ_PERMS, 'INITIATE_PAYMENTS'], consentValidityDays: 180 },
  ],
  'airtel-ke': [
    { id: 'airtel-ke-otp', type: 'PHONE_OTP', fields: [{ key: 'phone', kind: 'PHONE', labelKey: 'connect.field.phone' }], permissions: ['VIEW_ACCOUNT_DETAILS', 'INITIATE_PAYMENTS'], consentValidityDays: 180 },
  ],
  'kcb-ke': [
    { id: 'kcb-ke-otp', type: 'BANK_OTP', fields: [{ key: 'accountNumber', kind: 'ACCOUNT_NUMBER', labelKey: 'connect.field.accountNumber', minLength: 10, maxLength: 16 }], permissions: [...READ_PERMS, 'INITIATE_PAYMENTS'], consentValidityDays: 90 },
  ],
  'equity-ke': [
    { id: 'equity-ke-otp', type: 'BANK_OTP', fields: [{ key: 'accountNumber', kind: 'ACCOUNT_NUMBER', labelKey: 'connect.field.accountNumber', minLength: 10, maxLength: 13 }], permissions: [...READ_PERMS], consentValidityDays: 90 },
  ],
  'nmb-tz': [
    { id: 'nmb-otp', type: 'BANK_OTP', fields: [{ key: 'accountNumber', kind: 'ACCOUNT_NUMBER', labelKey: 'connect.field.accountNumber', minLength: 10, maxLength: 14 }], permissions: [...READ_PERMS], consentValidityDays: 90 },
  ],
};

/** Invented fee tables. KES is loosely shaped like a mobile money tariff; neither is any provider's real tariff. */
export function corridorFee(amount: number, currency = 'TZS'): number {
  if (currency === 'KES') {
    const table: [number, number][] = [[100, 0], [500, 7], [1000, 13], [1500, 23], [2500, 33], [3500, 53], [5000, 57], [7500, 78], [10000, 90], [15000, 100], [20000, 105]];
    return table.find(([max]) => amount <= max)?.[1] ?? 108;
  }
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

const KE_ROWS: [number, 'IN' | 'OUT', string, string, string | null][] = [
  [0.1, 'OUT', '1200', 'Electricity tokens', null],
  [0.6, 'IN', '4500', 'Received', 'Wanjiru Kamau'],
  [1.2, 'OUT', '3000', 'Transfer to bank', 'KCB Bank'],
  [2.4, 'OUT', '250', 'Airtime', null],
  [3.1, 'IN', '68000', 'Salary', 'Rift Valley Traders Ltd'],
  [4.7, 'OUT', '1850', 'Merchant payment', 'Mama Njeri Groceries'],
  [6.2, 'OUT', '900', 'Water bill', null],
];

export function seedAccountTransactions(accountId: string, currency: string, now: number): AccountTransaction[] {
  const day = 86_400_000;
  const rows: [number, 'IN' | 'OUT', string, string, string | null][] = currency === 'KES' ? KE_ROWS : [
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

// ---------- Welipa users, merchants and cards (all fictional) ----------

export type FixtureUser = { welipaId: string; name: string; phone: string; country: 'KE' | 'TZ' };

export const WELIPA_USERS: FixtureUser[] = [
  { welipaId: 'WLP-K7Q2-4815', name: 'Wanjiru Kamau', phone: '+254722000111', country: 'KE' },
  { welipaId: 'WLP-M3X9-2207', name: 'Otieno Odhiambo', phone: '+254733222444', country: 'KE' },
  { welipaId: 'WLP-T5B1-6632', name: 'Achieng Njoroge', phone: '+254711555777', country: 'KE' },
  { welipaId: 'WLP-N4R8-9051', name: 'Neema Kimaro', phone: '+255765111222', country: 'TZ' },
];

export type FixtureMerchant = {
  id: string;
  name: string;
  category: string;
  city: string;
  country: 'KE' | 'TZ';
  currency: string;
  tillNumber: string;
  /** What the merchant's acquirer accepts (invented). */
  accepts: { wallet: boolean; providers: string[]; cardBrands: ('VISA' | 'MASTERCARD')[] };
};

export const MERCHANTS: FixtureMerchant[] = [
  { id: 'm-kilele', name: 'Kilele Pharmacy', category: 'Pharmacy', city: 'Nairobi', country: 'KE', currency: 'KES', tillNumber: '512340', accepts: { wallet: true, providers: ['mpesa-ke', 'airtel-ke', 'kcb-ke'], cardBrands: ['VISA', 'MASTERCARD'] } },
  { id: 'm-savanna', name: 'Savanna Coffee House', category: 'Café', city: 'Nairobi', country: 'KE', currency: 'KES', tillNumber: '880112', accepts: { wallet: true, providers: ['mpesa-ke'], cardBrands: ['VISA'] } },
  { id: 'm-mama-njeri', name: 'Mama Njeri Groceries', category: 'Groceries', city: 'Nakuru', country: 'KE', currency: 'KES', tillNumber: '300455', accepts: { wallet: false, providers: ['mpesa-ke'], cardBrands: [] } },
  { id: 'm-zawadi', name: 'Duka la Zawadi', category: 'Groceries', city: 'Dar es Salaam', country: 'TZ', currency: 'TZS', tillNumber: '700918', accepts: { wallet: true, providers: ['mpesa-tz'], cardBrands: [] } },
];

/** GUID used in the demo merchant QR template. Real KE-QR GUIDs are assigned per payment service provider. */
export const DEMO_QR_GUID = 'ke.welipa.demo';

export const TEST_CARDS = {
  'visa-debit': { brand: 'VISA', funding: 'DEBIT', last4: '4242', expMonth: 12, expYear: 2029, issuerName: 'Demo Bank' },
  'mc-credit': { brand: 'MASTERCARD', funding: 'CREDIT', last4: '4444', expMonth: 8, expYear: 2028, issuerName: 'Demo Bank' },
  declined: null,
} as const;
export type TestCardKey = keyof typeof TEST_CARDS;
