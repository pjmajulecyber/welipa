import { flushDb, loadDb, resetDb } from './db';
import type { Scenario } from './scenarios';

/** Dev tools only (scenario switcher, reset). Not part of ApiClient. */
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
};
export { SCENARIOS, type Scenario } from './scenarios';
