import { makeTestClient } from '@/test/mockApi';

import { ApiError } from '../errors';

describe('ApiClient over the mock transport', () => {
  it('validates responses and returns typed data', async () => {
    const { api } = await makeTestClient();
    const accounts = await api.listAccounts();
    expect(accounts.length).toBeGreaterThan(0);
    const b = await api.getBalance('acc-airtel');
    expect(b.status).toBe('UNSUPPORTED');
  });

  it('returns the original transfer when an idempotency key is repeated', async () => {
    const { api } = await makeTestClient();
    const quote = await api.createQuote({ sourceAccountId: 'acc-mpesa', destination: { type: 'OWN_ACCOUNT', accountId: 'acc-crdb' }, amount: '50000', currency: 'TZS' });
    const first = await api.createTransfer({ quoteId: quote.id }, 'key-1');
    const again = await api.createTransfer({ quoteId: quote.id }, 'key-1');
    expect(again.id).toBe(first.id);
    const list = await api.listTransfers();
    expect(list.items.filter((t) => t.id === first.id)).toHaveLength(1);
  });

  it('refuses corridors other than M-Pesa → CRDB', async () => {
    const { api } = await makeTestClient();
    await expect(
      api.createQuote({ sourceAccountId: 'acc-crdb', destination: { type: 'OWN_ACCOUNT', accountId: 'acc-mpesa' }, amount: '50000', currency: 'TZS' }),
    ).rejects.toMatchObject({ code: 'CORRIDOR_UNAVAILABLE' });
  });

  it('refreshes an expired access token once, then retries', async () => {
    let t = Date.now();
    const { api } = await makeTestClient({ now: () => t });
    t += 16 * 60_000; // access token lifetime is 15 minutes
    await expect(api.getMe()).resolves.toMatchObject({ firstName: 'Asha' });
  });

  it('reports session expiry when refresh fails', async () => {
    const { api, db, onSessionExpired, tokens } = await makeTestClient();
    db.scenario = 'session_expired';
    await expect(api.getMe()).rejects.toBeInstanceOf(ApiError);
    expect(onSessionExpired).toHaveBeenCalled();
    expect(tokens.current).toBeNull();
  });

  it('surfaces offline as an ApiError', async () => {
    const { api, db } = await makeTestClient();
    db.scenario = 'offline';
    await expect(api.listAccounts()).rejects.toMatchObject({ code: 'OFFLINE' });
  });
});
