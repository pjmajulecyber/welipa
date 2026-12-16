import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { ApiProvider } from '@/api/ApiProvider';
import { buildApiClient } from '@/api';
import { DEV_TOOLS_ENABLED } from '@/dev/flags';
import { useSession } from '@/features/auth/session';
import { TransferWatcher } from '@/features/transfers/TransferWatcher';
import i18n from '@/i18n';
import { setupOnlineManager } from '@/lib/network';
import { createQueryClient } from '@/queryClient';
import { usePrefs } from '@/state/prefs';
import { ThemeProvider, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
setupOnlineManager();

const queryClient = createQueryClient();
const api = buildApiClient({ onSessionExpired: () => void useSession.getState().signOut('expired') });

/** Lock the app when it has been in the background for more than a minute. */
const BACKGROUND_LOCK_MS = 60_000;

function useBackgroundLock() {
  const lock = useSession((s) => s.lock);
  const since = useRef<number | null>(null);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') since.current = Date.now();
      if (state === 'active' && since.current && Date.now() - since.current > BACKGROUND_LOCK_MS) lock();
      if (state === 'active') since.current = null;
    });
    return () => sub.remove();
  }, [lock]);
}

function RootNavigator() {
  const theme = useTheme();
  const status = useSession((s) => s.status);
  useBackgroundLock();

  // Signing out drops everything cached for the previous session.
  useEffect(() => {
    if (status === 'signedOut') queryClient.clear();
  }, [status]);

  // Go to the entry screen of each state explicitly, rather than relying on history fallback.
  const previous = useRef<typeof status | null>(null);
  useEffect(() => {
    if (previous.current === status) return;
    previous.current = status;
    const target = { signedOut: '/welcome', needsPasscode: '/passcode-setup', locked: '/unlock', unlocked: '/', booting: null }[status];
    if (target) router.replace(target as '/');
  }, [status]);

  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      {status === 'unlocked' ? <TransferWatcher /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(onboarding)/welcome" />
          <Stack.Screen name="(onboarding)/language" />
          <Stack.Screen name="(auth)/phone" />
          <Stack.Screen name="(auth)/otp" />
          <Stack.Screen name="(auth)/session-expired" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'needsPasscode'}>
          <Stack.Screen name="(auth)/passcode-setup" options={{ gestureEnabled: false }} />
          <Stack.Screen name="(auth)/biometrics" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'locked'}>
          <Stack.Screen name="(auth)/unlock" options={{ gestureEnabled: false }} />
          <Stack.Screen name="(auth)/locked" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={status === 'unlocked'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="kyc/index" />
          <Stack.Screen name="kyc/details" />
          <Stack.Screen name="kyc/documents" />
          <Stack.Screen name="accounts/index" />
          <Stack.Screen name="transfer/index" />
          <Stack.Screen name="transfer/recipients" />
          <Stack.Screen name="receive/index" />
          <Stack.Screen name="receive/request" />
          <Stack.Screen name="scan/index" />
          <Stack.Screen name="pay/index" />
          <Stack.Screen name="pay/[merchantId]" />
          <Stack.Screen name="wallet/index" />
          <Stack.Screen name="wallet/add" />
          <Stack.Screen name="wallet/withdraw" />
          <Stack.Screen name="wallet/limits" />
          <Stack.Screen name="wallet/statement" />
          <Stack.Screen name="cards/add" />
          <Stack.Screen name="cards/[id]" />
          <Stack.Screen name="cards/preferences" />
          <Stack.Screen name="providers/[id]" />
          <Stack.Screen name="profile/devices" />
          <Stack.Screen name="profile/limits" />
          <Stack.Screen name="profile/privacy" />
          <Stack.Screen name="profile/confirm" />
          <Stack.Screen name="accounts/connect/index" />
          <Stack.Screen name="accounts/connect/details" />
          <Stack.Screen name="accounts/connect/consent" />
          <Stack.Screen name="accounts/connect/done" options={{ gestureEnabled: false }} />
          <Stack.Screen name="accounts/[id]/index" />
          <Stack.Screen name="accounts/[id]/verify" />
          <Stack.Screen name="accounts/[id]/permissions" />
          <Stack.Screen name="transfer/destination" />
          <Stack.Screen name="transfer/amount" />
          <Stack.Screen name="transfer/review" />
          <Stack.Screen name="transfer/[id]" />
          <Stack.Screen name="activity/[id]/index" />
          <Stack.Screen name="activity/[id]/report" />
          <Stack.Screen name="profile/details" />
          <Stack.Screen name="profile/notifications" />
          <Stack.Screen name="profile/notification-settings" />
          <Stack.Screen name="profile/security" />
          <Stack.Screen name="profile/passcode" />
          <Stack.Screen name="profile/permissions" />
          <Stack.Screen name="profile/help" />
          <Stack.Screen name="profile/language" />
        </Stack.Protected>
        <Stack.Protected guard={DEV_TOOLS_ENABLED}>
          <Stack.Screen name="dev" />
          <Stack.Screen name="dev-processor" options={{ presentation: 'modal' }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold });
  const status = useSession((s) => s.status);
  const boot = useSession((s) => s.boot);
  const language = usePrefs((s) => s.language);

  useEffect(() => {
    if (language && i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    void boot();
  }, [boot]);

  const ready = fontsLoaded && status !== 'booting';
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api}>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}
