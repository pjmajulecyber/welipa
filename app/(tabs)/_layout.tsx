import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home', 'home-outline'],
  accounts: ['wallet', 'wallet-outline'],
  transfer: ['swap-horizontal', 'swap-horizontal-outline'],
  activity: ['list', 'list-outline'],
  profile: ['person-circle', 'person-circle-outline'],
};

export default function TabsLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.line, minHeight: 60 },
        tabBarLabelStyle: { fontFamily: theme.fonts.semibold, fontSize: 12 },
        tabBarAllowFontScaling: false,
        tabBarIcon: ({ focused, color }) => {
          const pair = ICONS[route.name] ?? ICONS.index;
          return <Ionicons name={(focused ? pair?.[0] : pair?.[1]) ?? 'ellipse'} size={24} color={String(color)} />;
        },
      })}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="accounts" options={{ title: t('tabs.accounts') }} />
      <Tabs.Screen name="transfer" options={{ title: t('tabs.transfer') }} />
      <Tabs.Screen name="activity" options={{ title: t('tabs.activity') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
