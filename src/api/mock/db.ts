import AsyncStorage from '@react-native-async-storage/async-storage';

import type {
  Account,
  AccountTransaction,
  AppNotification,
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

export type MockDb = {
  version: 1;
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
  quotes: Record<string, Quote & { fingerprint: string }>;
  transfers: MockTransfer[];
  idempotency: Record<string, string>;
  disputes: Dispute[];
  /** Optional so databases saved before this field existed still load. */
  providerRequests?: ProviderRequest[];
  notifications: AppNotification[];
  notificationSettings: NotificationSettings;
  challenges: Record<string, { phone: string; purpose: 'register' | 'login' | 'recovery'; expiresAt: string }>;
};

const STORAGE_KEY = 'welipa.mockdb.v1';

let db: MockDb | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export async function loadDb(): Promise<MockDb> {
  if (db) return db;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb;
      if (parsed.version === 1) {
        db = parsed;
        return db;
      }
    }
  } catch {
    // fall through to a fresh seed
  }
  db = buildSeed('seeded', Date.now(), DEFAULT_SCENARIO);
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
export async function resetDb(kind: 'seeded' | 'empty', keepSessions = true): Promise<MockDb> {
  const prev = db ?? (await loadDb());
  const scenario = prev.scenario;
  const next = buildSeed(kind, Date.now(), scenario);
  if (keepSessions) next.sessions = prev.sessions;
  db = next;
  await flushDb();
  return db;
}

/** For tests: start from a known state without touching storage. */
export function setDbForTests(next: MockDb | null) {
  db = next;
}
