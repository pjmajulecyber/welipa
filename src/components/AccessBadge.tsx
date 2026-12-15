import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AccessLevel } from '@/api/schemas';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

const ICON: Record<AccessLevel, IconName> = {
  CONNECTED: 'link-outline',
  VERIFIED: 'shield-checkmark-outline',
  TRANSACTION_ENABLED: 'swap-horizontal',
};

/** The three access levels are always shown as distinct, labelled states. */
export function AccessBadge({ level }: { level: AccessLevel }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      <Icon name={ICON[level]} size={14} color="muted" />
      <AppText variant="meta" color="muted">
        {t(`access.${level}`)}
      </AppText>
    </View>
  );
}
