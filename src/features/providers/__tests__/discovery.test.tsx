import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { ConnectProviderScreen } from '@/features/accounts/screens/ConnectProviderScreen';
import { useConnectDraft } from '@/features/accounts/connectDraft';
import { renderWithProviders } from '@/test/render';
import { makeTestClient } from '@/test/mockApi';

import { RequestProviderScreen } from '../screens/RequestProviderScreen';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeEach(() => {
  mockPush.mockClear();
  mockParams = {};
  useConnectDraft.getState().reset();
});

async function renderDiscovery() {
  const client = await makeTestClient();
  await renderWithProviders(<ConnectProviderScreen />, client.api);
  // The seeded customer lives in Tanzania, so Tanzania is the default country.
  await screen.findByText('Popular in Tanzania');
  return client;
}

/** Screens keep names from breaking at hyphens (non-breaking hyphen). */
const nb = (s: string) => s.replace(/-/g, '\u2011');
const continueButton = () => screen.getByRole('button', { name: 'Continue' });
const search = (q: string) => fireEvent.changeText(screen.getByPlaceholderText('Bank, mobile money or country'), q);

describe('provider discovery', () => {
  it('defaults to the customer\'s country (Tanzania) with its providers preserved', async () => {
    await renderDiscovery();
    for (const name of [nb('M-Pesa'), 'CRDB Bank', 'NMB Bank', 'Airtel Money', 'Mixx by Yas', 'HaloPesa']) expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  });

  it('shows existing connected accounts as connected and still connectable', async () => {
    await renderDiscovery();
    expect(screen.getAllByText('Connected').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('radio', { name: /^M\u2011Pesa\./ }));
    expect(useConnectDraft.getState().providerId).toBe('mpesa-tz');
    await waitFor(() => expect(continueButton()).toBeEnabled());
  });

  it('switches country to Kenya: demo-backed providers can connect, the rest are coming soon', async () => {
    await renderDiscovery();
    await fireEvent.press(screen.getByRole('button', { name: 'Kenya' }));
    expect(await screen.findByText('Popular in Kenya')).toBeTruthy();
    expect(screen.getByText(nb('M-PESA Kenya'))).toBeTruthy();
    expect(screen.getByText('KCB Bank Kenya')).toBeTruthy();
    expect(screen.getAllByText('Available in demo').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Coming soon').length).toBeGreaterThan(0);
    // NCBA is in the directory only: it can't be selected, so nothing can be continued.
    await fireEvent.press(screen.getByRole('radio', { name: /^NCBA Bank Kenya\./ }));
    expect(useConnectDraft.getState().providerId).toBeNull();
    expect(continueButton()).toBeDisabled();
    await fireEvent.press(screen.getByRole('radio', { name: /^KCB Bank Kenya\./ }));
    expect(useConnectDraft.getState().providerId).toBe('kcb-ke');
  });

  it('View all shows the full Kenyan catalogue A–Z', async () => {
    await renderDiscovery();
    await fireEvent.press(screen.getByRole('button', { name: 'Kenya' }));
    await fireEvent.press(await screen.findByRole('button', { name: /^View all \d+ providers$/ }));
    expect(await screen.findByText('All providers in Kenya')).toBeTruthy();
    expect(screen.getByText('Victoria Commercial Bank')).toBeTruthy();
    expect(screen.getByText('Faulu Microfinance Bank')).toBeTruthy();
  });

  it('filters by mobile money, banks and microfinance banks', async () => {
    await renderDiscovery();
    await fireEvent.press(screen.getByRole('button', { name: 'Kenya' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Mobile money \(\d+\)$/ }));
    expect(await screen.findByText(nb('M-PESA Kenya'))).toBeTruthy();
    expect(screen.queryByText('KCB Bank Kenya')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: /^Banks \(\d+\)$/ }));
    expect(await screen.findByText('KCB Bank Kenya')).toBeTruthy();
    expect(screen.queryByText(nb('M-PESA Kenya'))).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Microfinance banks (14)' }));
    expect(await screen.findByText('All providers in Kenya')).toBeTruthy();
    expect(screen.getByText('Faulu Microfinance Bank')).toBeTruthy();
    expect(screen.queryByText('KCB Bank Kenya')).toBeNull();
  });

  it('says so when a country has nothing in a category yet', async () => {
    await renderDiscovery();
    await fireEvent.press(screen.getByRole('button', { name: 'Rwanda' }));
    await fireEvent.press(await screen.findByRole('button', { name: /^Banks \(0\)$/ }));
    expect(await screen.findByText(/No banks in Rwanda listed yet/)).toBeTruthy();
  });

  it('searches partially, across countries, and labels each result with its country', async () => {
    await renderDiscovery();
    await search('equ');
    expect(await screen.findByText('Equity Bank Kenya')).toBeTruthy();
    await search('KCB');
    expect(await screen.findByText('KCB Bank Kenya')).toBeTruthy();
    expect(screen.getByText('KCB Bank Tanzania')).toBeTruthy();
    expect(screen.getByText('Bank · Kenya')).toBeTruthy();
    await search('m-pesa');
    expect(await screen.findByText(nb('M-PESA Kenya'))).toBeTruthy();
    expect(screen.getByText(nb('M-Pesa'))).toBeTruthy();
  });

  it('shows an empty state and a way to request the provider when nothing matches', async () => {
    await renderDiscovery();
    await search('zzqxw bank');
    expect(await screen.findByText('No providers match “zzqxw bank”')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Request a provider' }));
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/accounts/connect/request', params: expect.objectContaining({ name: 'zzqxw bank', country: 'TZ' }) }));
  });

  it('shows official logos where bundled and a neutral glyph (never initials) otherwise', async () => {
    await renderDiscovery();
    await fireEvent.press(screen.getByRole('button', { name: 'Kenya' }));
    await screen.findByText('Popular in Kenya');
    // Equity, Co-op, NCBA, Absa, Family have bundled logos; KCB Kenya doesn't, and shows no "KB".
    const images = JSON.stringify(screen.toJSON()).match(/"type":"Image"/g) ?? [];
    expect(images.length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByText('KB')).toBeNull();
  });
});

describe('request a provider', () => {
  it('saves the request in the mock API and does not claim the provider is available', async () => {
    mockParams = { name: 'Daraja', country: 'KE', category: 'MICROFINANCE' };
    const { api, db } = await makeTestClient();
    await renderWithProviders(<RequestProviderScreen />, api);
    expect(screen.getByDisplayValue('Daraja')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByText('Request received')).toBeTruthy();
    expect(screen.getByText(/doesn't mean it's available in Welipa yet/)).toBeTruthy();
    await waitFor(() => expect(db.providerRequests).toHaveLength(1));
    expect(db.providerRequests?.[0]).toMatchObject({ name: 'Daraja', country: 'KE', category: 'MICROFINANCE', status: 'RECEIVED' });
  });

  it('needs a name and a type before it can be sent', async () => {
    const { api } = await makeTestClient();
    await renderWithProviders(<RequestProviderScreen />, api);
    const send = screen.getByRole('button', { name: 'Send request' });
    expect(send).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Provider name'), 'Equitel');
    expect(send).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Mobile money' }));
    expect(screen.getByRole('button', { name: 'Send request' })).toBeEnabled();
  });
});
