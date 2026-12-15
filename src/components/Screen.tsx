import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { DemoBadge } from './DemoBadge';
import { OfflineBanner } from './States';

type Props = {
  title?: string;
  headerRight?: ReactNode;
  children: ReactNode;
  /** Sticky area at the bottom (main actions within thumb reach). */
  footer?: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  scroll?: boolean;
};

export function Screen({ title, headerRight, children, footer, onRefresh, refreshing = false, scroll = true }: Props) {
  const { colors, space } = useTheme();
  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], paddingTop: space[2], minHeight: 56 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        {title ? (
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
        ) : null}
        <DemoBadge />
      </View>
      {headerRight}
    </View>
  );
  const body = (
    <View style={{ gap: space[4], padding: space[4], paddingTop: space[2] }}>
      <OfflineBanner />
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      {header}
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: space[8] }}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} /> : undefined}>
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{body}</View>
      )}
      {footer ? <View style={{ padding: space[4], borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface }}>{footer}</View> : null}
    </SafeAreaView>
  );
}
