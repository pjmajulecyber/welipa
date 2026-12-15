import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon } from '@/components';
import { useTheme } from '@/theme';

/**
 * A label/value line in a summary card. `changed` marks a value that differs from what the
 * customer saw before: a tinted background, an icon and the word "Changed" (never colour alone).
 */
export function DetailRow({ label, value, sub, changed, was, strong }: { label: string; value: ReactNode; sub?: string | null; changed?: boolean; was?: string | null; strong?: boolean }) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  return (
    <View
      accessible
      style={{ paddingHorizontal: space[4], paddingVertical: space[3], gap: 2, backgroundColor: changed ? colors.pendingSoft : 'transparent' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
        <AppText color="muted" style={{ flex: 1 }}>
          {label}
        </AppText>
        <View style={{ flexShrink: 1, alignItems: 'flex-end', maxWidth: '62%' }}>
          {typeof value === 'string' ? (
            <AppText weight={strong ? 'bold' : 'semibold'} align="right">
              {value}
            </AppText>
          ) : (
            value
          )}
        </View>
      </View>
      {sub ? (
        <AppText variant="meta" color="muted" align="right">
          {sub}
        </AppText>
      ) : null}
      {changed ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], justifyContent: 'flex-end' }}>
          <Icon name="alert-circle" size={16} color="pending" />
          <AppText variant="meta" weight="semibold" color="pending">
            {t('transfer.changed')}
            {was ? ` · ${t('transfer.was', { value: was })}` : ''}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
