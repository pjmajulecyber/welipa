import { screen } from '@testing-library/react-native';

import i18n from '@/i18n';
import { makeTestClient } from '@/test/mockApi';
import { renderWithProviders } from '@/test/render';

import { HomeScreen } from '../HomeScreen';

jest.mock('@/lib/features', () => ({ FEATURE_WALLET: false }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('HomeScreen with FEATURE_WALLET off', () => {
  it('hides the Welipa Wallet card and Add Money', async () => {
    const { api } = await makeTestClient();
    await renderWithProviders(<HomeScreen />, api);
    expect(await screen.findByText('TZS 1,495,300')).toBeOnTheScreen();
    expect(screen.getAllByText('Send Money').length).toBeGreaterThan(0);
    expect(screen.queryByText('WELIPA Wallet')).toBeNull();
    expect(screen.queryByText('Add Money')).toBeNull();
  });
});
