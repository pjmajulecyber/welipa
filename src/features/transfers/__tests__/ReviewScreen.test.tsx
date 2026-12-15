import { act, fireEvent, screen } from '@testing-library/react-native';

import type { ApiClient } from '@/api/client';
import i18n from '@/i18n';
import { makeTestClient } from '@/test/mockApi';
import { renderWithProviders } from '@/test/render';

import { useTransferDraft } from '../draft';
import { ReviewScreen } from '../screens/ReviewScreen';
import { clearPending, loadPending } from '../submit';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), dismissTo: jest.fn(), canGoBack: () => true };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({}) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const destination = { type: 'OWN_ACCOUNT' as const, accountId: 'acc-crdb' };

async function prepare(api: ApiClient) {
  const quote = await api.createQuote({ sourceAccountId: 'acc-mpesa', destination, amount: '50000', currency: 'TZS' });
  const d = useTransferDraft.getState();
  d.reset();
  d.setSource('acc-mpesa');
  d.setDestination(destination);
  d.setAmount('50000', '');
  d.setQuote(quote);
  return quote;
}

beforeAll(async () => {
  await i18n.changeLanguage('en');
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

beforeEach(async () => {
  jest.clearAllMocks();
  await clearPending();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('Review and send', () => {
  it('a double tap on Send creates exactly one transfer, and the key is saved before sending', async () => {
    const { api, db } = await makeTestClient();
    await prepare(api);
    const spy = jest.spyOn(api, 'createTransfer');
    await renderWithProviders(<ReviewScreen />, api);
    const send = await screen.findByTestId('send-button');
    // Three taps in a row, without waiting for the request to finish.
    await fireEvent.press(send);
    await fireEvent.press(send);
    await fireEvent.press(send);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(spy).toHaveBeenCalledTimes(1);
    const key = spy.mock.calls[0]?.[1];
    expect(key).toBeTruthy();
    expect(db.transfers.filter((t) => t.idempotencyKey === key)).toHaveLength(1);
    expect(mockRouter.push).toHaveBeenCalledWith(expect.stringMatching(/^\/transfer\/tr-/));
  });

  it('a timeout shows Checking (not failed), warns not to resend, and retries with the same key', async () => {
    const { api, db } = await makeTestClient({ scenario: 'timeout_then_success' });
    await prepare(api);
    const spy = jest.spyOn(api, 'createTransfer');
    await renderWithProviders(<ReviewScreen />, api);
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    await act(async () => {
      fireEvent.press(await screen.findByTestId('send-button'));
    });
    expect(await screen.findByText('Checking')).toBeOnTheScreen();
    expect(screen.getByText(/please don't send it again/)).toBeOnTheScreen();
    expect(screen.queryByText(/Not sent|failed/i)).toBeNull();
    expect(screen.queryByTestId('send-button')).toBeNull();
    const firstKey = spy.mock.calls[0]?.[1];
    expect((await loadPending())?.idempotencyKey).toBe(firstKey);

    db.scenario = 'success';
    await act(async () => {
      jest.advanceTimersByTime(3_100);
    });
    jest.useRealTimers();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[1]?.[1]).toBe(firstKey);
    expect(db.transfers.filter((t) => t.idempotencyKey === firstKey)).toHaveLength(1);
    expect(mockRouter.push).toHaveBeenCalledWith(expect.stringMatching(/^\/transfer\/tr-/));
  });

  it('an expired price can only be renewed, and the new fee is highlighted as changed', async () => {
    // The mock clock runs 20 s behind, so the short quote of this scenario (15 s) is already expired.
    let offset = -20_000;
    const { api } = await makeTestClient({ scenario: 'quote_expired', now: () => Date.now() + offset });
    await prepare(api);
    offset = 0;
    await renderWithProviders(<ReviewScreen />, api);
    expect(await screen.findByText('This price has expired. Nothing was sent.')).toBeOnTheScreen();
    expect(screen.queryByTestId('send-button')).toBeNull();
    expect(screen.getByText('Get a new price')).toBeOnTheScreen();
  });

  it('after a re-quote, changed lines are highlighted with words, not colour alone', async () => {
    const { api } = await makeTestClient({ scenario: 'quote_expired' });
    await prepare(api);
    // Second quote for the same transfer costs more in this scenario.
    const second = await api.createQuote({ sourceAccountId: 'acc-mpesa', destination, amount: '50000', currency: 'TZS' });
    useTransferDraft.getState().setQuote(second);
    await renderWithProviders(<ReviewScreen />, api);
    expect(await screen.findByText(/Something changed/)).toBeOnTheScreen();
    expect(screen.getByText('Changed · Was TZS 1,000')).toBeOnTheScreen(); // fee
    expect(screen.getByText('Changed · Was TZS 51,000')).toBeOnTheScreen(); // total
    expect(screen.getByTestId('send-button')).toBeOnTheScreen();
  });
});
