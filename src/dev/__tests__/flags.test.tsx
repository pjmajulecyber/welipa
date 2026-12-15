import { screen } from '@testing-library/react-native';

import { renderWelcome } from '@/test/renderWelcome';

import { devToolsEnabled } from '../flags';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => false }), Redirect: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

describe('developer tools gating', () => {
  it('is enabled only for a development build in mock mode', () => {
    expect(devToolsEnabled({ dev: true, apiMode: 'mock' })).toBe(true);
    expect(devToolsEnabled({ dev: false, apiMode: 'mock' })).toBe(false);
    expect(devToolsEnabled({ dev: true, apiMode: 'http' })).toBe(false);
    expect(devToolsEnabled({ dev: false, apiMode: 'http' })).toBe(false);
  });

  it('is off when EXPO_PUBLIC_API_MODE=http, even in development', () => {
    const prev = process.env.EXPO_PUBLIC_API_MODE;
    process.env.EXPO_PUBLIC_API_MODE = 'http';
    jest.isolateModules(() => {
      expect(require('../flags').DEV_TOOLS_ENABLED).toBe(false);
    });
    process.env.EXPO_PUBLIC_API_MODE = prev;
  });

  it('is off in a production build', () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    const prev = g.__DEV__;
    g.__DEV__ = false;
    jest.isolateModules(() => {
      expect(require('../flags').DEV_TOOLS_ENABLED).toBe(false);
    });
    g.__DEV__ = prev;
  });

  it('shows the demo sign-in shortcut in a dev mock build', async () => {
    await renderWelcome();
    expect(screen.getByText('Skip sign-in as demo customer (Asha)')).toBeOnTheScreen();
  });
});
