import { screen } from '@testing-library/react-native';

import { renderWelcome } from '@/test/renderWelcome';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => false }), Redirect: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
// Evaluate the real flags module as a production build would (__DEV__ === false).
jest.mock('@/dev/flags', () => {
  const g = globalThis as unknown as { __DEV__: boolean };
  const prev = g.__DEV__;
  g.__DEV__ = false;
  const actual = jest.requireActual('@/dev/flags');
  g.__DEV__ = prev;
  return actual;
});

it('never shows the demo shortcut in a production build, even in mock mode', async () => {
  expect(require('../flags').DEV_TOOLS_ENABLED).toBe(false);
  await renderWelcome();
  expect(screen.getByText('Get started')).toBeOnTheScreen();
  expect(screen.queryByTestId('dev-shortcuts')).toBeNull();
});

it('refuses to run the demo sign-in', async () => {
  const { devSignInAsDemo } = require('../devSignIn');
  await expect(devSignInAsDemo({})).rejects.toThrow('disabled');
});
