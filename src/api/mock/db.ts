import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  Account,
  AccountTransaction,
  AppNotification,
  Beneficiary,
  Card,
  CardEnrollment,
  CardPreferences,
  Destination,
  PaymentRequest,
  WalletEntry,
  Device,
  Dispute,
  ProviderRequest,
  KycStatus,
  Me,
  NotificationSettings,
  Quote,
  Transfer,
} from '../schemas';
import { DEFAULT_SCENARIO, type Scenario } from './scenarios';
import { buildSeed } from './seed';

/**
 * State of the simulated backend, persisted between launches.
 * This is fake server data. It never contains auth tokens or full account identifiers.
 */

export type BalanceRecord = { available: string; asOf: string };

/** A scheduled status change, applied when its time has passed. */
export type ScriptStep = { status: string; atMs: number; note: string | null; failureCode?: string; failureReason?: string };

export type MockTransfer = Transfer & {
  /** Steps to apply after the customer authorises. Times are absolute epoch ms once authorised. */
  script: ScriptStep[];
  /** For seeded transfers the script already has absolute times. */
  scriptAnchored: boolean;
};

export type MockMarket = 'KE' | 'TZ';

/** Beneficiary as stored on the server: the full identifier never leaves the backend. */
export type MockBeneficiary = Beneficiary & { identifier: string };

export type MockWallet = {
  status: 'ACTIVE' | 'RESTRICTED' | 'VERIFICATION_REQUIRED';
  tier: 'BASIC' | 'FULL';
  issuer: string;
  /** One sub-wallet per currency. Balances are derived from `opening` and the ledger. */
  accounts: { walletId: string; currency: string; opening: string }[];
};

export type MockDb = {
  version: 2;
  market: MockMarket;
  scenario: Scenario;
  seededAt: number;
  user: Me | null;
  /** Session ids that are signed in. Access tokens are derived, never stored. */
  sessions: string[];
  devices: Device[];
  kyc: KycStatus;
  kycDocType?: string;
  accounts: Account[];
  balances: Record<string, BalanceRecord>;
  accountTransactions: Record<string, AccountTransaction[]>;
  pendingVerifications: Record<string, { accountId: string; expiresAt: string }>;
  /** `identifier` is the full destination identifier; it stays server-side. */
  quotes: Record<string, Quote & { fingerprint: string; identifier: string; original: Destination }>;
  transfers: MockTransfer[];
  idempotency: Record<string, string>;
  disputes: Dispute[];
  /** Optional so databases saved before this field existed still load. */
  providerRequests?: ProviderRequest[];
  welipaId: string | null;
  wallet: MockWallet | null;
  walletEntries: WalletEntry[];
  beneficiaries: MockBeneficiary[];
  paymentRequests: PaymentRequest[];
  /** Resolved QR codes by qrId (dynamic amount / reference are bound to the id). */
  qrs: Record<string, { merchantId: string; amount: string | null; currency: string; reference: string | null; expiresAt: string | null }>;
  cards: Card[];
  cardEnrollments: CardEnrollment[];
  cardPreferences: CardPreferences;
  notifications: AppNotification[];
  notificationSettings: NotificationSettings;
  challenges: Record<string, { phone: string; purpose: 'register' | 'login' | 'recovery'; expiresAt: string }>;
};

/** v2: wallet, cards, merchants, Kenyan demo customer. Older saved demo data is replaced. */
const STORAGE_KEY = 'welipa.mockdb.v2';
export const DEFAULT_MOCK_MARKET: MockMarket = 'KE';

let db: MockDb | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export async function loadDb(): Promise<MockDb> {
  if (db) return db;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb;
      if (parsed.version === 2) {
        db = parsed;
        return db;
      }
    }
  } catch {
    // fall through to a fresh seed
  }
  db = buildSeed('seeded', Date.now(), DEFAULT_SCENARIO, DEFAULT_MOCK_MARKET);
  scheduleSave();
  return db;
}

export function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (db) void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }, 50);
}

export async function flushDb() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (db) await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

/** Replaces the whole mock state. Keeps the signed-in session so the app doesn't sign out. */
export async function resetDb(kind: 'seeded' | 'empty', keepSessions = true, market?: MockMarket): Promise<MockDb> {
  const prev = db ?? (await loadDb());
  const scenario = prev.scenario;
  const next = buildSeed(kind, Date.now(), scenario, market ?? prev.market);
  if (keepSessions) next.sessions = prev.sessions;
  db = next;
  await flushDb();
  return db;
}

/** For tests: start from a known state without touching storage. */
export function setDbForTests(next: MockDb | null) {
  db = next;
}
