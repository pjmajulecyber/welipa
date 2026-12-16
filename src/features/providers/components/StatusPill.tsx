import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components';
import { useTheme } from '@/theme';

import type { DiscoveryStatus } from '../status';

/** Small, non-interactive status label for a provider in discovery. Colour is never the only signal. */
export function StatusPill({ status }: { status: DiscoveryStatus }) {
  const { t } = useTranslation();
  const { colors, radius, space } = useTheme();
  const tone =
    status === 'AVAILABLE_IN_DEMO' || status === 'CONNECTION_SUPPORTED'
      ? { bg: colors.primarySoft, fg: 'primary' as const }
      : status === 'CONNECTED'
        ? { bg: colors.successSoft, fg: 'success' as const }
        : status === 'TEMPORARILY_UNAVAILABLE'
          ? { bg: colors.pendingSoft, fg: 'pending' as const }
          : { bg: colors.surfaceAlt, fg: 'muted' as const };
  return (
    <View style={{ backgroundColor: tone.bg, borderRadius: radius.pill, paddingHorizontal: space[2], paddingVertical: 2, flexShrink: 0 }}>
      <AppText variant="meta" weight="semibold" color={tone.fg} numberOfLines={1}>
        {t(`directory.status.${status}`)}
      </AppText>
    </View>
  );
}
