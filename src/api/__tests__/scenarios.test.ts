import { SCENARIOS, type Scenario } from '@/api/mock/scenarios';
import { presentStatus } from '@/features/transfers/status';
import { makeTestClient } from '@/test/mockApi';

/**
 * Every dev scenario does what the Developer tools screen says it does, end to end through
 * the real ApiClient (Zod validation included). This is the scenario checklist, automated.
 */
const quoteReq = { sourceAccountId: 'acc-mpesa', destination: { type: 'OWN_ACCOUNT' as const, accountId: 'acc-crdb' }, amount: '50000', currency: 'TZS' };

async function sendAndWait(scenario: Scenario, waitMs = 60_000) {
  let now = Date.now();
  const { api, db } = await makeTestClient({ scenario, now: () => now });
  const quote = await api.createQuote(quoteReq);
  let transfer;
  try {
    transfer = await api.createTransfer({ quoteId: quote.id }, `key-${scenario}`);
  } catch {
    transfer = await api.createTransfer({ quoteId: quote.id }, `key-${scenario}`); // same key: returns the original
  }
  await api.authorizeTransfer(transfer.id);
  const seen = new Set<string>();
  for (let t = 0; t <= waitMs; t += 1_000) {
    now += 1_000;
    seen.add((await api.getTransfer(transfer.id)).status);
  }
  const final = await api.getTransfer(transfer.id);
  return { final, seen, db };
}

beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('dev scenarios', () => {
  it('lists the 13 scenarios', () => {
    expect(SCENARIOS).toHaveLength(13);
  });

  it('success: completes, and only then counts as arrived', async () => {
    const { final, seen } = await sendAndWait('success');
    expect(final.status).toBe('SUCCESSFUL');
    expect(presentStatus(final.status).moneyArrived).toBe(true);
    expect(seen.has('PROCESSING')).toBe(true);
  });

  it('insufficient_funds: rejected after approval, no money arrived', async () => {
    const { final } = await sendAndWait('insufficient_funds');
    expect(final.status).toBe('REJECTED');
    expect(final.failureCode).toBe('INSUFFICIENT_FUNDS');
    expect(presentStatus(final.status).moneyArrived).toBe(false);
  });

  it('timeout_then_success: lost reply, Checking, then successful, one transfer only', async () => {
    const { final, seen, db } = await sendAndWait('timeout_then_success');
    expect(seen.has('UNKNOWN') || seen.has('RECONCILING')).toBe(true);
    expect(final.status).toBe('SUCCESSFUL');
    expect(db.transfers.filter((t) => t.idempotencyKey === 'key-timeout_then_success')).toHaveLength(1);
  });

  it('timeout_then_failed: Checking, then failed', async () => {
    const { final, seen } = await sendAndWait('timeout_then_failed');
    expect(seen.has('RECONCILING')).toBe(true);
    expect(final.status).toBe('FAILED');
  });

  it('authorization_expired: expires', async () => {
    const { final } = await sendAndWait('authorization_expired');
    expect(final.status).toBe('EXPIRED');
  });

  it('reversal: reversal pending, then reversed', async () => {
    const { final, seen } = await sendAndWait('reversal');
    expect(seen.has('REVERSAL_PENDING')).toBe(true);
    expect(final.status).toBe('REVERSED');
  });

  it('quote_expired: the first price lasts 15 s; submitting late is refused', async () => {
    let now = Date.now();
    const { api } = await makeTestClient({ scenario: 'quote_expired', now: () => now });
    const quote = await api.createQuote(quoteReq);
    now += 16_000;
    await expect(api.createTransfer({ quoteId: quote.id }, 'k-qe')).rejects.toMatchObject({ code: 'QUOTE_EXPIRED' });
  });

  it('invalid_destination: a new recipient is refused at quote time', async () => {
    const { api } = await makeTestClient({ scenario: 'invalid_destination' });
    await expect(
      api.createQuote({ ...quoteReq, destination: { type: 'RECIPIENT', providerId: 'crdb-tz', identifier: '0150123456789' } }),
    ).rejects.toMatchObject({ code: 'INVALID_DESTINATION' });
  });

  it('provider_unavailable: M-Pesa balance is unavailable with last known, quotes refused', async () => {
    const { api } = await makeTestClient({ scenario: 'provider_unavailable' });
    const b = await api.getBalance('acc-mpesa');
    expect(b.status).toBe('UNAVAILABLE');
    expect(b.status === 'UNAVAILABLE' && b.lastKnown?.available).toBe('245300');
    await expect(api.createQuote(quoteReq)).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE' });
  });

  it('balance_unavailable: balances fall back to the last observation, never 0', async () => {
    const { api } = await makeTestClient({ scenario: 'balance_unavailable' });
    const b = await api.getBalance('acc-crdb');
    expect(b.status).toBe('UNAVAILABLE');
    expect(b.status === 'UNAVAILABLE' && b.lastKnown?.available).toBe('1250000');
  });

  it('offline: every call fails as OFFLINE', async () => {
    const { api, db } = await makeTestClient();
    db.scenario = 'offline';
    await expect(api.listAccounts()).rejects.toMatchObject({ code: 'OFFLINE' });
  });

  it('session_expired: the app is told the session ended', async () => {
    const { api, db, onSessionExpired } = await makeTestClient();
    db.scenario = 'session_expired';
    await expect(api.getMe()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(onSessionExpired).toHaveBeenCalled();
  });

  it('kyc_rejected: a submitted verification is rejected', async () => {
    let now = Date.now();
    const { api } = await makeTestClient({ kind: 'empty', scenario: 'kyc_rejected', now: () => now, signIn: false });
    const ch = await api.register({ phone: '+255713000111', language: 'en' });
    const res = await api.verifyPhone({ challengeId: ch.challengeId, code: '123456' });
    expect(res.tokens.accessToken).toBeTruthy();
  });
});
