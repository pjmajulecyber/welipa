import type { Card } from '../schemas';
import { flushDb, loadDb, resetDb, type MockMarket } from './db';
import { TEST_CARDS, type TestCardKey } from './fixtures';
import type { Scenario } from './scenarios';
import { DEMO_PHONES } from './seed';

/** Dev tools only (scenario switcher, reset, demo market, simulated card processor). Not part of ApiClient. */
export const mockControl = {
  async getScenario(): Promise<Scenario> {
    return (await loadDb()).scenario;
  },
  async setScenario(s: Scenario) {
    const db = await loadDb();
    db.scenario = s;
    await flushDb();
  },
  async reset(kind: 'seeded' | 'empty') {
    await resetDb(kind);
  },
  async getMarket(): Promise<MockMarket> {
    return (await loadDb()).market;
  },
  /** Switches the demo customer (Kenya or Tanzania) and reseeds. */
  async setMarket(market: MockMarket) {
    await resetDb('seeded', true, market);
  },
  async demoPhone(): Promise<string> {
    return DEMO_PHONES[(await loadDb()).market];
  },
  /**
   * Stands in for the card processor's hosted page in demo mode. The customer picks a test card;
   * nothing is typed, and no card number exists anywhere in the app or the demo backend.
   */
  async completeCardEnrollment(enrollmentId: string, testCard: TestCardKey) {
    const db = await loadDb();
    const e = db.cardEnrollments.find((x) => x.id === enrollmentId);
    if (!e || e.status !== 'PENDING') return;
    const spec = TEST_CARDS[testCard];
    if (!spec) {
      e.status = 'FAILED';
      e.failureReason = 'The card issuer declined the card. Nothing was saved.';
    } else {
      const card: Card = {
        id: `card-${Math.random().toString(36).slice(2, 10)}`,
        ...spec,
        currency: db.wallet?.accounts[0]?.currency ?? 'KES',
        status: 'ACTIVE',
        isDefault: db.cards.length === 0,
        addedAt: new Date().toISOString(),
      };
      db.cards.push(card);
      e.status = 'COMPLETED';
      e.card = card;
    }
    await flushDb();
  },
  async cancelCardEnrollment(enrollmentId: string) {
    const db = await loadDb();
    const e = db.cardEnrollments.find((x) => x.id === enrollmentId);
    if (e && e.status === 'PENDING') {
      e.status = 'FAILED';
      e.failureReason = 'You closed the card form. Nothing was saved.';
    }
    await flushDb();
  },
};
export { SCENARIOS, type Scenario } from './scenarios';
export { TEST_CARDS, type TestCardKey } from './fixtures';
export type { MockMarket } from './db';
