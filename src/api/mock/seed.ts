import type { Account, Card, Me, WalletEntry } from '../schemas';
import type { MockBeneficiary, MockDb, MockMarket, MockTransfer, MockWallet } from './db';
import { seedAccountTransactions } from './fixtures';
import { describeTransfer, syncLedger } from './wallet';
import type { Scenario } from './scenarios';

/** Demo phone numbers per market. The mock serves one customer at a time. */
export const DEMO_PHONES: Record<MockMarket, string> = { KE: '+254712345678', TZ: '+255754123456' };

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Fictional demo customer. */
const DEMO_USER = (now: number): Me => ({
  id: 'user-demo',
  phone: '+255754123456',
  firstName: 'Asha',
  lastName: 'Mussa',
  email: null,
  language: 'en',
  country: 'TZ',
  kycStatus: 'APPROVED',
  createdAt: new Date(now - 40 * DAY).toISOString(),
});

/** Fictional Kenyan demo customer (default market: Kenya is the first pilot). */
const DEMO_USER_KE = (now: number): Me => ({
  id: 'user-demo-ke',
  phone: DEMO_PHONES.KE,
  firstName: 'Amani',
  lastName: 'Wekesa',
  email: null,
  language: 'en',
  country: 'KE',
  kycStatus: 'APPROVED',
  createdAt: new Date(now - 60 * DAY).toISOString(),
});

function iso(ms: number) {
  return new Date(ms).toISOString();
}

function seededAccounts(now: number): Account[] {
  const base = { consentExpiresAt: iso(now + 150 * DAY), connectedAt: iso(now - 30 * DAY) };
  return [
    {
      ...base,
      id: 'acc-mpesa',
      providerId: 'mpesa-tz',
      alias: 'M-Pesa main',
      maskedIdentifier: '•••• 3456',
      holderName: 'Asha Mussa',
      currency: 'TZS',
      accessLevel: 'TRANSACTION_ENABLED',
      capabilities: ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'WALLET_TO_WALLET', 'WALLET_TO_BANK', 'PAYMENT_STATUS', 'REFUND'],
      permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS', 'INITIATE_PAYMENTS'],
      isDefault: true,
    },
    {
      ...base,
      id: 'acc-crdb',
      providerId: 'crdb-tz',
      alias: 'Salary',
      maskedIdentifier: '•••• 4821',
      holderName: 'Asha Mussa',
      currency: 'TZS',
      accessLevel: 'TRANSACTION_ENABLED',
      capabilities: ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'BANK_TO_WALLET', 'BANK_TO_BANK', 'PAYMENT_STATUS'],
      permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS', 'INITIATE_PAYMENTS'],
      isDefault: false,
    },
    {
      ...base,
      id: 'acc-airtel',
      providerId: 'airtel-tz',
      alias: null,
      maskedIdentifier: '•••• 8812',
      holderName: 'Asha Mussa',
      currency: 'TZS',
      accessLevel: 'VERIFIED',
      capabilities: ['ACCOUNT_VERIFY', 'PAYMENT_STATUS'],
      permissions: ['VIEW_ACCOUNT_DETAILS'],
      isDefault: false,
    },
    {
      ...base,
      id: 'acc-crdb-usd',
      providerId: 'crdb-tz',
      alias: 'Dollar savings',
      maskedIdentifier: '•••• 7710',
      holderName: 'Asha Mussa',
      currency: 'USD',
      accessLevel: 'VERIFIED',
      capabilities: ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY'],
      permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS'],
      isDefault: false,
    },
    {
      ...base,
      id: 'acc-nmb',
      providerId: 'nmb-tz',
      alias: null,
      maskedIdentifier: '•••• 0392',
      holderName: null,
      currency: 'TZS',
      accessLevel: 'CONNECTED',
      capabilities: [],
      permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS'],
      isDefault: false,
    },
  ];
}

function transfer(partial: Partial<MockTransfer> & Pick<MockTransfer, 'id' | 'status' | 'amount' | 'fee' | 'total' | 'createdAt' | 'timeline'>): MockTransfer {
  return {
    quoteId: `q-${partial.id}`,
    idempotencyKey: null,
    sourceAccountId: 'acc-mpesa',
    sourceKind: 'ACCOUNT',
    sourceProviderId: 'mpesa-tz',
    kind: 'TRANSFER',
    direction: 'OUT',
    sender: null,
    destination: { type: 'OWN_ACCOUNT', accountId: 'acc-crdb', providerId: 'crdb-tz', maskedIdentifier: '•••• 4821', name: 'Asha Mussa', nameConfirmed: true, merchant: null, paymentReference: null },
    currency: 'TZS',
    note: null,
    reference: `WL${partial.id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}`,
    providerReference: null,
    failureReason: null,
    failureCode: null,
    cancellable: false,
    disputable: false,
    authorization: null,
    updatedAt: partial.createdAt,
    script: [],
    scriptAnchored: true,
    ...partial,
  };
}

function seededTransfers(now: number): MockTransfer[] {
  const t0 = now - 25 * MIN;
  return [
    // Unconfirmed: shows "Checking" on Home, resolves to success about 3 minutes after seeding.
    transfer({
      id: 'tr-seed-checking',
      status: 'RECONCILING',
      amount: '150000',
      fee: '2500',
      total: '152500',
      createdAt: iso(t0),
      updatedAt: iso(now - 10 * MIN),
      timeline: [
        { status: 'CREATED', at: iso(t0), note: null },
        { status: 'AWAITING_AUTHORIZATION', at: iso(t0 + 5_000), note: null },
        { status: 'PROCESSING', at: iso(t0 + 40_000), note: null },
        { status: 'PENDING_PROVIDER', at: iso(t0 + 50_000), note: null },
        { status: 'UNKNOWN', at: iso(t0 + 2 * MIN), note: 'No response from M-Pesa in time.' },
        { status: 'RECONCILING', at: iso(now - 10 * MIN), note: null },
      ],
      script: [{ status: 'SUCCESSFUL', atMs: now + 3 * MIN, note: null }],
      disputable: false,
    }),
    transfer({
      id: 'tr-seed-ok1',
      status: 'SUCCESSFUL',
      amount: '50000',
      fee: '1000',
      total: '51000',
      createdAt: iso(now - 1 * DAY - 3 * HOUR),
      timeline: [
        { status: 'CREATED', at: iso(now - 1 * DAY - 3 * HOUR), note: null },
        { status: 'AWAITING_AUTHORIZATION', at: iso(now - 1 * DAY - 3 * HOUR + 4_000), note: null },
        { status: 'PROCESSING', at: iso(now - 1 * DAY - 3 * HOUR + 30_000), note: null },
        { status: 'SUCCESSFUL', at: iso(now - 1 * DAY - 3 * HOUR + 45_000), note: null },
      ],
      providerReference: 'SLK4H7Q2PZ',
      disputable: true,
    }),
    transfer({
      id: 'tr-seed-fail',
      status: 'FAILED',
      amount: '400000',
      fee: '4000',
      total: '404000',
      createdAt: iso(now - 3 * DAY),
      destination: { type: 'RECIPIENT', accountId: null, providerId: 'crdb-tz', maskedIdentifier: '•••• 1187', name: 'Juma Mwakyusa', nameConfirmed: true, merchant: null, paymentReference: null },
      timeline: [
        { status: 'CREATED', at: iso(now - 3 * DAY), note: null },
        { status: 'AWAITING_AUTHORIZATION', at: iso(now - 3 * DAY + 4_000), note: null },
        { status: 'PROCESSING', at: iso(now - 3 * DAY + 30_000), note: null },
        { status: 'FAILED', at: iso(now - 3 * DAY + 60_000), note: null },
      ],
      failureCode: 'INSUFFICIENT_FUNDS',
      failureReason: 'M-Pesa said there was not enough money in the account. No money left your account.',
    }),
    transfer({
      id: 'tr-seed-ok2',
      status: 'SUCCESSFUL',
      amount: '20000',
      fee: '1000',
      total: '21000',
      createdAt: iso(now - 5 * DAY),
      destination: { type: 'RECIPIENT', accountId: null, providerId: 'crdb-tz', maskedIdentifier: '•••• 5530', name: 'Neema Kimaro', nameConfirmed: true, merchant: null, paymentReference: null },
      timeline: [
        { status: 'CREATED', at: iso(now - 5 * DAY), note: null },
        { status: 'PROCESSING', at: iso(now - 5 * DAY + 30_000), note: null },
        { status: 'SUCCESSFUL', at: iso(now - 5 * DAY + 50_000), note: null },
      ],
      providerReference: 'SLB2M9X1QA',
      disputable: true,
    }),
    transfer({
      id: 'tr-seed-expired',
      status: 'EXPIRED',
      amount: '75000',
      fee: '2500',
      total: '77500',
      createdAt: iso(now - 6 * DAY),
      timeline: [
        { status: 'CREATED', at: iso(now - 6 * DAY), note: null },
        { status: 'AWAITING_AUTHORIZATION', at: iso(now - 6 * DAY + 4_000), note: null },
        { status: 'EXPIRED', at: iso(now - 6 * DAY + 5 * MIN), note: null },
      ],
    }),
  ];
}

export const DEMO_ISSUER = 'Demo e-money issuer (not a real wallet)';

export function emptyWallet(market: MockMarket, status: MockWallet['status'] = 'VERIFICATION_REQUIRED'): MockWallet {
  const currency = market === 'KE' ? 'KES' : 'TZS';
  return { status, tier: status === 'ACTIVE' ? 'FULL' : 'BASIC', issuer: DEMO_ISSUER, accounts: [{ walletId: `wal-${currency.toLowerCase()}`, currency, opening: '0' }] };
}

const baseExtras = (market: MockMarket) => ({
  welipaId: null as string | null,
  wallet: null as MockWallet | null,
  walletEntries: [] as WalletEntry[],
  beneficiaries: [] as MockBeneficiary[],
  paymentRequests: [],
  qrs: {},
  cards: [] as Card[],
  cardEnrollments: [],
  cardPreferences: { preferredMerchantSource: 'WALLET' as const, allowOnlinePayments: true, notifyEveryCardPayment: true },
  market,
});

/** `market` picks the demo customer. Tests default to the original Tanzanian customer. */
export function buildSeed(kind: 'seeded' | 'empty', now: number, scenario: Scenario, market: MockMarket = 'TZ'): MockDb {
  if (market === 'KE') return buildKenyaSeed(kind, now, scenario);
  const db = buildTanzaniaSeed(kind, now, scenario);
  if (kind === 'seeded') {
    db.welipaId = 'WLP-A5H4-3021';
    db.wallet = emptyWallet('TZ', 'ACTIVE');
  }
  return db;
}

function buildTanzaniaSeed(kind: 'seeded' | 'empty', now: number, scenario: Scenario): MockDb {

  const seeded = kind === 'seeded';
  const accounts = seeded ? seededAccounts(now) : [];
  return {
    version: 2,
    ...baseExtras('TZ'),
    scenario,
    seededAt: now,
    user: seeded ? DEMO_USER(now) : null,
    sessions: [],
    devices: [],
    kyc: seeded
      ? { status: 'APPROVED', submittedAt: iso(now - 39 * DAY), decidedAt: iso(now - 38 * DAY), rejectionReason: null, documentsReceived: ['FRONT', 'BACK', 'SELFIE'], caseId: 'KYC-20418' }
      : { status: 'NOT_STARTED', submittedAt: null, decidedAt: null, rejectionReason: null, documentsReceived: [], caseId: null },
    accounts,
    balances: seeded
      ? {
          'acc-mpesa': { available: '245300', asOf: iso(now - 6 * MIN) },
          'acc-crdb': { available: '1250000', asOf: iso(now - 2 * HOUR) },
          'acc-crdb-usd': { available: '820.50', asOf: iso(now - 1 * DAY - 2 * HOUR) },
        }
      : {},
    accountTransactions: Object.fromEntries(accounts.map((a) => [a.id, seedAccountTransactions(a.id, a.currency, now)])),
    pendingVerifications: {},
    quotes: {},
    transfers: seeded ? seededTransfers(now) : [],
    idempotency: {},
    disputes: [],
    notifications: seeded
      ? [
          { id: 'n-1', kind: 'TRANSFER', title: 'Checking a transfer', body: 'We are still confirming TZS 150,000 to CRDB Bank with M-Pesa.', transferId: 'tr-seed-checking', accountId: null, read: false, createdAt: iso(now - 10 * MIN) },
          { id: 'n-2', kind: 'TRANSFER', title: 'Transfer completed', body: 'TZS 50,000 reached CRDB Bank.', transferId: 'tr-seed-ok1', accountId: null, read: true, createdAt: iso(now - 1 * DAY - 3 * HOUR) },
          { id: 'n-3', kind: 'ACCOUNT', title: 'Confirm your NMB account', body: 'Confirm you own this account to see its balance.', transferId: null, accountId: 'acc-nmb', read: false, createdAt: iso(now - 2 * DAY) },
        ]
      : [],
    notificationSettings: { transferUpdates: true, securityAlerts: true, balanceReminders: false, productNews: false, sms: true },
    challenges: {},
  };
}

// ---------- Kenya (default demo market) ----------

function kenyaAccounts(now: number): Account[] {
  const base = { consentExpiresAt: iso(now + 150 * DAY), connectedAt: iso(now - 45 * DAY), holderName: 'Amani Wekesa', currency: 'KES' };
  const full = ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS', 'INITIATE_PAYMENTS'] as Account['permissions'];
  return [
    { ...base, id: 'acc-mpesa-ke', providerId: 'mpesa-ke', alias: 'M-PESA', maskedIdentifier: '•••• 5678', accessLevel: 'TRANSACTION_ENABLED', capabilities: ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'WALLET_TO_WALLET', 'WALLET_TO_BANK', 'PAYMENT_STATUS', 'REFUND'], permissions: full, isDefault: true },
    { ...base, id: 'acc-kcb', providerId: 'kcb-ke', alias: 'Salary', maskedIdentifier: '•••• 2207', accessLevel: 'TRANSACTION_ENABLED', capabilities: ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY', 'BANK_TO_WALLET', 'BANK_TO_BANK', 'PAYMENT_STATUS'], permissions: full, isDefault: false },
    { ...base, id: 'acc-equity', providerId: 'equity-ke', alias: 'Savings', maskedIdentifier: '•••• 8814', accessLevel: 'VERIFIED', capabilities: ['ACCOUNT_VERIFY', 'BALANCE_INQUIRY', 'TRANSACTION_HISTORY'], permissions: ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS'], isDefault: false },
    { ...base, id: 'acc-airtel-ke', providerId: 'airtel-ke', alias: null, maskedIdentifier: '•••• 0931', holderName: null, accessLevel: 'CONNECTED', capabilities: [], permissions: ['VIEW_ACCOUNT_DETAILS'], isDefault: false },
  ];
}

const WALLET_SRC = { sourceKind: 'WALLET' as const, sourceAccountId: 'wal-kes', sourceProviderId: 'welipa-wallet' };
const TO_WALLET = { type: 'WALLET' as const, accountId: null, providerId: 'welipa-wallet', maskedIdentifier: 'Welipa Wallet', name: 'Amani Wekesa', nameConfirmed: true, merchant: null, paymentReference: null };

function done(at: number, extra: { status: string; at: number }[] = []) {
  return [
    { status: 'CREATED', at: iso(at), note: null },
    { status: 'AWAITING_AUTHORIZATION', at: iso(at + 3_000), note: null },
    { status: 'PROCESSING', at: iso(at + 20_000), note: null },
    ...extra.map((e) => ({ status: e.status, at: iso(e.at), note: null })),
  ];
}

function kenyaTransfers(now: number): MockTransfer[] {
  const ke = { currency: 'KES', sourceAccountId: 'acc-mpesa-ke', sourceProviderId: 'mpesa-ke' };
  const ok = (at: number) => done(at, [{ status: 'SUCCESSFUL', at: at + 40_000 }]);
  const t0 = now - 25 * MIN;
  return [
    transfer({
      ...ke,
      id: 'tr-ke-checking',
      status: 'RECONCILING',
      amount: '5000', fee: '57', total: '5057',
      createdAt: iso(t0), updatedAt: iso(now - 8 * MIN),
      destination: { type: 'OWN_ACCOUNT', accountId: 'acc-kcb', providerId: 'kcb-ke', maskedIdentifier: '•••• 2207', name: 'Amani Wekesa', nameConfirmed: true, merchant: null, paymentReference: null },
      timeline: [...done(t0), { status: 'UNKNOWN', at: iso(t0 + 2 * MIN), note: 'No response from M-PESA in time.' }, { status: 'RECONCILING', at: iso(now - 8 * MIN), note: null }],
      script: [{ status: 'SUCCESSFUL', atMs: now + 3 * MIN, note: null }],
    }),
    transfer({
      ...ke,
      id: 'tr-ke-topup2', kind: 'WALLET_TOP_UP', status: 'PENDING_PROVIDER',
      amount: '3000', fee: '53', total: '3053',
      createdAt: iso(now - 12 * MIN), updatedAt: iso(now - 11 * MIN),
      destination: TO_WALLET,
      timeline: [...done(now - 12 * MIN), { status: 'PENDING_PROVIDER', at: iso(now - 11 * MIN), note: null }],
      script: [{ status: 'SUCCESSFUL', atMs: now + 2 * MIN, note: null }],
    }),
    transfer({
      ...ke, ...WALLET_SRC,
      id: 'tr-ke-coffee', kind: 'MERCHANT_PAYMENT', status: 'SUCCESSFUL',
      amount: '650', fee: '0', total: '650',
      createdAt: iso(now - 1 * DAY - 2 * HOUR),
      destination: { type: 'MERCHANT', accountId: null, providerId: 'welipa-merchant', maskedIdentifier: 'Till 880112', name: 'Savanna Coffee House', nameConfirmed: true, merchant: { id: 'm-savanna', name: 'Savanna Coffee House', category: 'Café', verified: true, tillNumber: '880112' }, paymentReference: null },
      timeline: ok(now - 1 * DAY - 2 * HOUR), providerReference: 'WMP7Q2K1', disputable: true,
    }),
    transfer({
      ...ke,
      id: 'tr-ke-in1', kind: 'RECEIVED', direction: 'IN', status: 'SUCCESSFUL',
      sourceAccountId: 'external', sourceProviderId: 'welipa',
      sender: { name: 'Wanjiru Kamau', maskedIdentifier: 'WLP-K7Q2-4815', providerId: 'welipa' },
      amount: '2500', fee: '0', total: '2500',
      createdAt: iso(now - 2 * DAY), destination: TO_WALLET, note: 'Lunch',
      timeline: ok(now - 2 * DAY), providerReference: 'WIN4815A',
    }),
    transfer({
      ...ke,
      id: 'tr-ke-p2p', status: 'SUCCESSFUL',
      amount: '1500', fee: '23', total: '1523',
      createdAt: iso(now - 3 * DAY),
      destination: { type: 'RECIPIENT', accountId: null, providerId: 'mpesa-ke', maskedIdentifier: '•••• 2444', name: 'Otieno Odhiambo', nameConfirmed: true, merchant: null, paymentReference: null },
      timeline: ok(now - 3 * DAY), providerReference: 'SKA9L2M4QX', disputable: true,
    }),
    transfer({
      ...ke,
      id: 'tr-ke-topup1', kind: 'WALLET_TOP_UP', status: 'SUCCESSFUL',
      amount: '10000', fee: '90', total: '10090',
      createdAt: iso(now - 4 * DAY), destination: TO_WALLET,
      timeline: ok(now - 4 * DAY), providerReference: 'SKB3N7P1RT',
    }),
    transfer({
      ...ke,
      id: 'tr-ke-refund', kind: 'REFUND', direction: 'IN', status: 'SUCCESSFUL',
      sourceAccountId: 'external', sourceProviderId: 'welipa-merchant',
      sender: { name: 'Kilele Pharmacy', maskedIdentifier: 'Till 512340', providerId: 'welipa-merchant' },
      amount: '340', fee: '0', total: '340',
      createdAt: iso(now - 4 * DAY + 3 * HOUR), destination: TO_WALLET, note: 'Item out of stock',
      timeline: ok(now - 4 * DAY + 3 * HOUR), providerReference: 'WRF5123A',
    }),
    transfer({
      ...ke,
      id: 'tr-ke-card', kind: 'MERCHANT_PAYMENT', status: 'SUCCESSFUL',
      sourceKind: 'CARD', sourceAccountId: 'card-visa', sourceProviderId: 'card',
      amount: '2340', fee: '0', total: '2340',
      createdAt: iso(now - 5 * DAY),
      destination: { type: 'MERCHANT', accountId: null, providerId: 'welipa-merchant', maskedIdentifier: 'Till 512340', name: 'Kilele Pharmacy', nameConfirmed: true, merchant: { id: 'm-kilele', name: 'Kilele Pharmacy', category: 'Pharmacy', verified: true, tillNumber: '512340' }, paymentReference: null },
      timeline: ok(now - 5 * DAY), providerReference: 'CRD88A21', disputable: true,
    }),
    transfer({
      ...ke,
      id: 'tr-ke-fail', status: 'FAILED', sourceAccountId: 'acc-kcb', sourceProviderId: 'kcb-ke',
      amount: '25000', fee: '105', total: '25105',
      createdAt: iso(now - 6 * DAY),
      destination: { type: 'RECIPIENT', accountId: null, providerId: 'equity-ke', maskedIdentifier: '•••• 3390', name: 'Achieng Njoroge', nameConfirmed: true, merchant: null, paymentReference: null },
      timeline: done(now - 6 * DAY, [{ status: 'FAILED', at: now - 6 * DAY + 60_000 }]),
      failureCode: 'PROVIDER_DECLINED', failureReason: 'KCB Bank declined the payment. No money left your account.',
    }),
    transfer({
      ...ke, ...WALLET_SRC,
      id: 'tr-ke-withdraw', kind: 'WALLET_WITHDRAWAL', status: 'SUCCESSFUL',
      amount: '1000', fee: '25', total: '1025',
      createdAt: iso(now - 8 * DAY),
      destination: { type: 'OWN_ACCOUNT', accountId: 'acc-mpesa-ke', providerId: 'mpesa-ke', maskedIdentifier: '•••• 5678', name: 'Amani Wekesa', nameConfirmed: true, merchant: null, paymentReference: null },
      timeline: ok(now - 8 * DAY), providerReference: 'SKW1X0C9LM',
    }),
  ];
}

function buildKenyaSeed(kind: 'seeded' | 'empty', now: number, scenario: Scenario): MockDb {
  const empty = buildTanzaniaSeed('empty', now, scenario);
  if (kind === 'empty') return { ...empty, market: 'KE' };
  const accounts = kenyaAccounts(now);
  const db: MockDb = {
    ...empty,
    market: 'KE',
    user: DEMO_USER_KE(now),
    welipaId: 'WLP-A8F3-1029',
    kyc: { status: 'APPROVED', submittedAt: iso(now - 59 * DAY), decidedAt: iso(now - 58 * DAY), rejectionReason: null, documentsReceived: ['FRONT', 'BACK', 'SELFIE'], caseId: 'KYC-31877' },
    accounts,
    balances: {
      'acc-mpesa-ke': { available: '18420', asOf: iso(now - 4 * MIN) },
      'acc-kcb': { available: '142300', asOf: iso(now - 1 * HOUR) },
      'acc-equity': { available: '56780', asOf: iso(now - 5 * HOUR) },
    },
    accountTransactions: Object.fromEntries(accounts.map((a) => [a.id, seedAccountTransactions(a.id, a.currency, now)])),
    transfers: kenyaTransfers(now),
    wallet: { ...emptyWallet('KE', 'ACTIVE'), accounts: [{ walletId: 'wal-kes', currency: 'KES', opening: '5000' }] },
    cards: [
      { id: 'card-visa', brand: 'VISA', funding: 'DEBIT', last4: '4242', expMonth: 12, expYear: 2029, issuerName: 'Demo Bank', currency: 'KES', status: 'ACTIVE', isDefault: true, addedAt: iso(now - 20 * DAY) },
      { id: 'card-mc', brand: 'MASTERCARD', funding: 'CREDIT', last4: '4444', expMonth: 8, expYear: 2028, issuerName: 'Demo Bank', currency: 'KES', status: 'ACTIVE', isDefault: false, addedAt: iso(now - 9 * DAY) },
    ],
    beneficiaries: [
      { id: 'ben-wanjiru', kind: 'WELIPA_USER', name: 'Wanjiru Kamau', providerId: 'welipa', maskedIdentifier: 'WLP-K7Q2-4815', identifier: 'WLP-K7Q2-4815', saved: true, timesUsed: 6, lastUsedAt: iso(now - 2 * DAY) },
      { id: 'ben-otieno', kind: 'MOBILE_MONEY', name: 'Otieno Odhiambo', providerId: 'mpesa-ke', maskedIdentifier: '•••• 2444', identifier: '+254733222444', saved: true, timesUsed: 4, lastUsedAt: iso(now - 3 * DAY) },
      { id: 'ben-achieng', kind: 'BANK', name: 'Achieng Njoroge', providerId: 'equity-ke', maskedIdentifier: '•••• 3390', identifier: '0170123393390', saved: false, timesUsed: 1, lastUsedAt: iso(now - 6 * DAY) },
    ],
    notifications: [
      { id: 'n-ke-1', kind: 'TRANSFER', title: 'Checking a transfer', body: 'We are still confirming KES 5,000 to KCB Bank with M-PESA.', transferId: 'tr-ke-checking', accountId: null, read: false, createdAt: iso(now - 8 * MIN) },
      { id: 'n-ke-2', kind: 'TRANSFER', title: 'Money received', body: 'Wanjiru Kamau sent you KES 2,500.', transferId: 'tr-ke-in1', accountId: null, read: true, createdAt: iso(now - 2 * DAY) },
      { id: 'n-ke-3', kind: 'ACCOUNT', title: 'Confirm your Airtel Money account', body: 'Confirm you own this account to use it in Welipa.', transferId: null, accountId: 'acc-airtel-ke', read: false, createdAt: iso(now - 3 * DAY) },
    ],
  };
  for (const t of db.transfers) syncLedger(db, t, describeTransfer);
  return db;
}
