import { fireEvent, screen } from '@testing-library/react-native';

import type { Transfer } from '@/api/schemas';
import i18n from '@/i18n';
import { dayLabel } from '@/lib/dates';
import { makeTestClient } from '@/test/mockApi';
import { renderWithProviders } from '@/test/render';

import { matchesFilter } from '../../transfers/status';
import { ActivityScreen } from '../ActivityScreen';
import { receiptHtml } from '../receipt';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true }) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('activity filters', () => {
  it('groups statuses through the single mapping; unknown statuses count as Checking', () => {
    expect(matchesFilter('SUCCESSFUL', 'completed')).toBe(true);
    expect(matchesFilter('RECONCILING', 'checking')).toBe(true);
    expect(matchesFilter('SOMETHING_NEW', 'checking')).toBe(true);
    expect(matchesFilter('SOMETHING_NEW', 'completed')).toBe(false);
    expect(matchesFilter('EXPIRED', 'notCompleted')).toBe(true);
    expect(matchesFilter('AWAITING_AUTHORIZATION', 'inProgress')).toBe(true);
    expect(matchesFilter('FAILED', 'all')).toBe(true);
  });

  it('labels days as Today, Yesterday or a date', () => {
    const t = i18n.t.bind(i18n);
    const now = new Date('2026-12-15T12:00:00');
    expect(dayLabel('2026-12-15T08:00:00', t, now)).toBe('Today');
    expect(dayLabel('2026-12-14T23:00:00', t, now)).toBe('Yesterday');
    expect(dayLabel('2026-12-01T10:00:00', t, now)).toBe('1 Dec');
  });
});

describe('ActivityScreen', () => {
  it('lists transfers by day and filters to the ones still being checked', async () => {
    const { api } = await makeTestClient();
    await renderWithProviders(<ActivityScreen />, api);
    expect(await screen.findByText(/^\d+ payments$/)).toBeOnTheScreen();
    // The newest seeded transfer is 25 minutes old, so it is under Today or (just after midnight) Yesterday.
    expect(screen.getAllByText(/^(Today|Yesterday)$/).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Checking' }));
    expect(await screen.findByText('1 payment')).toBeOnTheScreen();
  });

  it('filters by type on the server: merchant payments, money received, card', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    await renderWithProviders(<ActivityScreen />, api);
    await screen.findByText(/^\d+ payments$/);
    await fireEvent.press(screen.getByRole('button', { name: 'Merchant' }));
    expect(await screen.findByText('Paid Savanna Coffee House')).toBeOnTheScreen();
    expect(screen.queryByText(/^From /)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Received' }));
    expect(await screen.findByText(/^From /)).toBeOnTheScreen();
    expect(screen.queryByText(/^Paid /)).toBeNull();
  });
});

describe('receipt', () => {
  const base = {
    id: 'tr-1', quoteId: 'q', idempotencyKey: 'k', sourceAccountId: 'a', sourceKind: 'ACCOUNT', sourceProviderId: 'mpesa-tz',
    kind: 'TRANSFER', direction: 'OUT', sender: null,
    destination: { type: 'OWN_ACCOUNT', accountId: 'b', providerId: 'crdb-tz', maskedIdentifier: '•••• 4821', name: 'Asha', nameConfirmed: true, merchant: null, paymentReference: null },
    amount: '50000', fee: '1000', total: '51000', currency: 'TZS', note: '<b>rent</b>', reference: 'WL123', providerReference: 'SL9',
    failureReason: null, failureCode: null, cancellable: false, disputable: true, authorization: null, timeline: [],
    createdAt: '2026-12-15T10:00:00Z', updatedAt: '2026-12-15T10:01:00Z',
  } satisfies Omit<Transfer, 'status'>;
  const parties = { from: 'M-Pesa main', to: 'Salary', providerName: 'M-Pesa' };

  it('is only produced for completed transfers', () => {
    expect(() => receiptHtml({ ...base, status: 'RECONCILING' }, parties, i18n.t.bind(i18n))).toThrow();
    expect(() => receiptHtml({ ...base, status: 'FAILED' }, parties, i18n.t.bind(i18n))).toThrow();
  });

  it('says Welipa never held the money, marks demo data and escapes text', () => {
    const html = receiptHtml({ ...base, status: 'SUCCESSFUL' }, parties, i18n.t.bind(i18n));
    expect(html).toContain('TZS 51,000');
    expect(html).toContain('Welipa never held it');
    expect(html).toContain('DEMO DATA');
    expect(html).toContain('&lt;b&gt;rent&lt;/b&gt;');
    expect(html).not.toMatch(/PIN/);
  });
});

describe('notifications from the mock backend', () => {
  it('a completed transfer produces a "completed" notification, never before', async () => {
    let now = Date.now();
    const { api } = await makeTestClient({ now: () => now });
    const quote = await api.createQuote({ sourceAccountId: 'acc-mpesa', destination: { type: 'OWN_ACCOUNT', accountId: 'acc-crdb' }, amount: '20000', currency: 'TZS' });
    const tr = await api.createTransfer({ quoteId: quote.id }, 'notify-key');
    await api.authorizeTransfer(tr.id);
    now += 5_000;
    let list = await api.listNotifications();
    expect(list.filter((n) => n.transferId === tr.id)).toHaveLength(0);
    now += 10_000;
    list = await api.listNotifications();
    const mine = list.filter((n) => n.transferId === tr.id);
    expect(mine).toHaveLength(1);
    expect(mine[0]?.title).toBe('Transfer completed');
  });
});
