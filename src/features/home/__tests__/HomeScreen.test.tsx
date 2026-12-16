import { fireEvent, screen } from '@testing-library/react-native';

import i18n from '@/i18n';
import { makeTestClient } from '@/test/mockApi';
import { renderWithProviders } from '@/test/render';

import { HomeScreen } from '../HomeScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('HomeScreen', () => {
  it('shows per-currency subtotals, the unconfirmed transfer first, and balance reasons', async () => {
    const { api } = await makeTestClient();
    await renderWithProviders(<HomeScreen />, api);

    expect(await screen.findByText('Hello, Asha')).toBeOnTheScreen();
    expect(await screen.findByText('Needs your attention')).toBeOnTheScreen();
    // Timeout/reconciling is "Checking", with the do-not-resend warning.
    expect(screen.getAllByText('Checking').length).toBeGreaterThan(0);
    expect(screen.getByText(/please don't send it again/)).toBeOnTheScreen();

    // TZS subtotal: M-Pesa 245,300 + CRDB 1,250,000. Airtel has no balance; NMB not verified.
    expect(await screen.findByText('TZS 1,495,300')).toBeOnTheScreen();
    expect(screen.getByText('From 2 of 4 accounts. 2 not available.')).toBeOnTheScreen();
    // USD is never added to TZS.
    expect(screen.getAllByText('USD 820.50')).toHaveLength(2); // summary + account row
    expect(screen.getByText("Airtel Money doesn't share balances with apps")).toBeOnTheScreen();
    expect(screen.getByText('Confirm this account is yours to see its balance')).toBeOnTheScreen();
    // No account shows a made-up zero. The one "TZS 0" is the wallet's balance as the backend reports it.
    expect(screen.queryAllByText('TZS 0')).toHaveLength(1);
  });

  it('leads a new customer to connect an account', async () => {
    const { api, tokens } = await makeTestClient({ kind: 'empty', signIn: false });
    // An empty seed has no user; register one.
    const ch = await api.register({ phone: '+255713000111', language: 'en' });
    await api.verifyPhone({ challengeId: ch.challengeId, code: '123456' }).then((r) => tokens.setTokens(r.tokens));
    await renderWithProviders(<HomeScreen />, api);
    expect(await screen.findByText('Connect your first account')).toBeOnTheScreen();
  });
});

describe('HomeScreen dashboard (Kenya)', () => {
  beforeEach(() => mockPush.mockClear());

  it('shows recent transactions, spending per currency and real payment actions', async () => {
    const { api } = await makeTestClient({ market: 'KE' });
    await renderWithProviders(<HomeScreen />, api);

    expect(await screen.findByText('Recent transactions')).toBeOnTheScreen();
    expect(screen.getByText('Spending this month')).toBeOnTheScreen();
    expect(await screen.findByText('Successful payments only. Each currency is shown on its own.')).toBeOnTheScreen();
    expect(screen.queryByText('Coming soon')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Scan & Pay'));
    expect(mockPush).toHaveBeenLastCalledWith('/scan');
    await fireEvent.press(screen.getByLabelText('Pay merchant'));
    expect(mockPush).toHaveBeenLastCalledWith('/pay');
    await fireEvent.press(screen.getByLabelText('Receive Money'));
    expect(mockPush).toHaveBeenLastCalledWith('/receive');
  });
});
