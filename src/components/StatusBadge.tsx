import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { presentStatus, statusLabelKey, type StatusTone } from '@/features/transfers/status';
import { useTheme, type ColorTokens } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

export const TONE_COLORS: Record<StatusTone, { fg: keyof ColorTokens; bg: keyof ColorTokens }> = {
  neutral: { fg: 'muted', bg: 'surfaceAlt' },
  pending: { fg: 'pending', bg: 'pendingSoft' },
  success: { fg: 'success', bg: 'successSoft' },
  danger: { fg: 'danger', bg: 'dangerSoft' },
  checking: { fg: 'checking', bg: 'checkingSoft' },
};

/** Status is always icon + words, never colour alone. */
export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const p = presentStatus(status);
  const tone = TONE_COLORS[p.tone];
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors[tone.bg], alignSelf: 'flex-start' }}>
      <Icon name={p.icon} size={14} color={tone.fg} />
      <AppText variant="meta" weight="semibold" color={tone.fg}>
        {t(statusLabelKey(status).label)}
      </AppText>
    </View>
  );
}
