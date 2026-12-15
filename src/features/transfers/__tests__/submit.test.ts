import { makeTestClient } from '@/test/mockApi';

import { diffQuotes, quoteSecondsLeft } from '../draft';
import { pollDelay } from '../hooks';
import { clearPending, loadPending, recoverPending, savePending, submitPending } from '../submit';

const quoteReq = { sourceAccountId: 'acc-mpesa', destination: { type: 'OWN_ACCOUNT' as const, accountId: 'acc-crdb' }, amount: '50000', currency: 'TZS' };

beforeAll(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(async () => {
  await clearPending();
});

describe('submitting a transfer', () => {
  it('reuses the idempotency key on retry: a lost reply never creates a second payment', async () => {
    const { api, db } = await makeTestClient({ scenario: 'timeout_then_success' });
    const quote = await api.createQuote(quoteReq);
    const p = { idempotencyKey: 'key-retry', quoteId: quote.id, startedAt: new Date().toISOString(), amount: quote.amount, currency: 'TZS' };
    await savePending(p);

    const first = await submitPending(api, p);
    // The server created it but the reply was lost: we must not call it failed.
    expect(first.kind).toBe('uncertain');
    expect(await loadPending()).toMatchObject({ idempotencyKey: 'key-retry' });

    db.scenario = 'success'; // the network is fine again
    const second = await submitPending(api, p);
    expect(second.kind).toBe('created');
    const third = await submitPending(api, p);
    expect(third.kind === 'created' && second.kind === 'created' && third.transfer.id === second.transfer.id).toBe(true);
    expect(db.transfers.filter((t) => t.idempotencyKey === 'key-retry')).toHaveLength(1);
  });

  it('treats a definitive refusal as "not sent" and clears the saved submission', async () => {
    let now = Date.now();
    const { api } = await makeTestClient({ now: () => now });
    const quote = await api.createQuote(quoteReq);
    const p = { idempotencyKey: 'key-expired', quoteId: quote.id, startedAt: new Date().toISOString(), amount: quote.amount, currency: 'TZS' };
    await savePending(p);
    now += 10 * 60_000; // long past the quote's expiry
    const out = await submitPending(api, p);
    expect(out.kind).toBe('rejected');
    expect(out.kind === 'rejected' && out.error.code).toBe('QUOTE_EXPIRED');
    expect(await loadPending()).toBeNull();
  });
});

describe('recovery after restart', () => {
  it('re-sends the saved submission with the same key and finds the original transfer', async () => {
    const { api, db } = await makeTestClient({ scenario: 'timeout_then_success' });
    const quote = await api.createQuote(quoteReq);
    const p = { idempotencyKey: 'key-restart', quoteId: quote.id, startedAt: new Date().toISOString(), amount: quote.amount, currency: 'TZS' };
    await savePending(p);
    // App sends, the reply is lost, then the app is killed before it can retry.
    expect((await submitPending(api, p)).kind).toBe('uncertain');

    // "Restart": only what's in secure storage survives.
    db.scenario = 'success';
    const outcome = await recoverPending(api);
    expect(outcome?.kind).toBe('created');
    expect(db.transfers.filter((t) => t.idempotencyKey === 'key-restart')).toHaveLength(1);
    // Next start: nothing left to recover.
    expect(await recoverPending(api)).toBeNull();
    expect(await loadPending()).toBeNull();
  });

  it('when the request never reached the server, recovery sends it once', async () => {
    const { api, db } = await makeTestClient();
    const quote = await api.createQuote(quoteReq);
    await savePending({ idempotencyKey: 'key-never-sent', quoteId: quote.id, startedAt: new Date().toISOString(), amount: quote.amount, currency: 'TZS' });
    const outcome = await recoverPending(api);
    expect(outcome?.kind).toBe('created');
    expect(db.transfers.filter((t) => t.idempotencyKey === 'key-never-sent')).toHaveLength(1);
  });
});

describe('quotes', () => {
  it('counts down to expiry and never below zero', () => {
    const now = Date.parse('2026-01-01T10:00:00Z');
    expect(quoteSecondsLeft({ expiresAt: '2026-01-01T10:02:00Z' }, now)).toBe(120);
    expect(quoteSecondsLeft({ expiresAt: '2026-01-01T09:59:00Z' }, now)).toBe(0);
  });

  it('a re-quote after expiry reports what changed (quote_expired scenario raises the fee)', async () => {
    const { api } = await makeTestClient({ scenario: 'quote_expired' });
    const first = await api.createQuote(quoteReq);
    const second = await api.createQuote(quoteReq);
    expect(diffQuotes(first, second)).toEqual(['fee', 'total']);
    expect(diffQuotes(null, second)).toEqual([]);
  });
});

describe('status polling', () => {
  it('polls quickly right after a change, then backs off to 30 seconds', () => {
    expect(pollDelay(0)).toBe(2000);
    expect(pollDelay(60_000)).toBe(5000);
    expect(pollDelay(5 * 60_000)).toBe(15000);
    expect(pollDelay(60 * 60_000)).toBe(30000);
  });
});
