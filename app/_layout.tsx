import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { ApiProvider } from '@/api/ApiProvider';
import { buildApiClient } from '@/api';
import { bootstrapDemoSession } from '@/dev/bootstrapDemoSession';
import i18n from '@/i18n';
import { logger } from '@/lib/logger';
import { setupOnlineManager } from '@/lib/network';
import { createQueryClient } from '@/queryClient';
import { usePrefs } from '@/state/prefs';
import { ThemeProvider, useTheme } from '@/theme';

void SplashScreen.preventAutoHideAsync();
setupOnlineManager();

const queryClient = createQueryClient();
const api = buildApiClient();

function ThemedStack() {
  const theme = useTheme();
  return (
    <>
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold });
  const [sessionReady, setSessionReady] = useState(false);
  const language = usePrefs((s) => s.language);

  useEffect(() => {
    if (language && i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  useEffect(() => {
    bootstrapDemoSession(api)
      .catch((e: unknown) => logger.warn('Demo session bootstrap failed', e))
      .finally(() => setSessionReady(true));
  }, []);

  const ready = fontsLoaded && sessionReady;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ApiProvider client={api}>
        <ThemeProvider>
          <ThemedStack />
        </ThemeProvider>
      </ApiProvider>
    </QueryClientProvider>
  );
}
