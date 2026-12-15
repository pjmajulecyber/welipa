import type { Account, Me } from '../schemas';
import type { MockDb, MockTransfer } from './db';
import { seedAccountTransactions } from './fixtures';
import type { Scenario } from './scenarios';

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
    sourceProviderId: 'mpesa-tz',
    destination: { type: 'OWN_ACCOUNT', accountId: 'acc-crdb', providerId: 'crdb-tz', maskedIdentifier: '•••• 4821', name: 'Asha Mussa', nameConfirmed: true },
    currency: 'TZS',
    note: null,
    reference: `UM${partial.id.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)}`,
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
      destination: { type: 'RECIPIENT', accountId: null, providerId: 'crdb-tz', maskedIdentifier: '•••• 1187', name: 'Juma Mwakyusa', nameConfirmed: true },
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
      destination: { type: 'RECIPIENT', accountId: null, providerId: 'crdb-tz', maskedIdentifier: '•••• 5530', name: 'Neema Kimaro', nameConfirmed: true },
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

export function buildSeed(kind: 'seeded' | 'empty', now: number, scenario: Scenario): MockDb {
  const seeded = kind === 'seeded';
  const accounts = seeded ? seededAccounts(now) : [];
  return {
    version: 1,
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
