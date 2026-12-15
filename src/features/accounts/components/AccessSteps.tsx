import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AccessLevel } from '@/api/schemas';
import { AppText, Icon } from '@/components';
import { useTheme } from '@/theme';

const LEVELS: AccessLevel[] = ['CONNECTED', 'VERIFIED', 'TRANSACTION_ENABLED'];

/** The three access levels as steps, with the reached ones ticked. */
export function AccessSteps({ level }: { level: AccessLevel }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const reached = LEVELS.indexOf(level);
  return (
    <View style={{ paddingHorizontal: space[4], paddingVertical: space[3], gap: space[3] }}>
      {LEVELS.map((l, i) => {
        const done = i <= reached;
        const label = t(`accounts.accessSteps.${l}`);
        const hint = t(`accounts.accessStepHint.${l}`);
        return (
          <View key={l} accessible accessibilityLabel={`${label}. ${done ? t('common.yes') : t('common.no')}. ${hint}`} style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
            <Icon name={done ? 'checkmark-circle' : 'ellipse-outline'} color={done ? 'success' : 'muted'} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight={done ? 'semibold' : 'regular'} color={done ? 'ink' : 'muted'}>
                {label}
              </AppText>
              <AppText variant="meta" color="muted">
                {hint}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}
