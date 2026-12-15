import { WelcomeScreen } from '@/features/auth/screens/WelcomeScreen';
import { usePrefs } from '@/state/prefs';

import { makeTestClient } from './mockApi';
import { renderWithProviders } from './render';

export async function renderWelcome() {
  usePrefs.setState({ language: 'en' });
  const { api } = await makeTestClient({ signIn: false });
  return renderWithProviders(<WelcomeScreen />, api);
}
