import { screen } from '@testing-library/react-native';

import { renderWelcome } from '@/test/renderWelcome';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => false }), Redirect: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
// Simulate EXPO_PUBLIC_API_MODE=http in a development build.
jest.mock('@/api/config', () => ({ API_MODE: 'http', API_URL: '', IS_MOCK: false }));

it('never shows the demo shortcut or developer tools in http mode', async () => {
  expect(require('../flags').DEV_TOOLS_ENABLED).toBe(false);
  await renderWelcome();
  expect(screen.getByText('Get started')).toBeOnTheScreen();
  expect(screen.queryByTestId('dev-shortcuts')).toBeNull();
  expect(screen.queryByText('Skip sign-in as demo customer (Asha)')).toBeNull();
});
