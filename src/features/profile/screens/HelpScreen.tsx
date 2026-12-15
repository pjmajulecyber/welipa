import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, Divider, Screen } from '@/components';
import { useTheme } from '@/theme';

const QA = [1, 2, 3, 4, 5] as const;

export function HelpScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <Screen title={t('help.title')} back>
      <Card padded={false}>
        {QA.map((n, i) => (
          <View key={n}>
            {i > 0 ? <Divider inset={space[4]} /> : null}
            <View style={{ padding: space[4], gap: space[1] }}>
              <AppText weight="semibold" accessibilityRole="header">
                {t(`help.q${n}`)}
              </AppText>
              <AppText color="muted">{t(`help.a${n}`)}</AppText>
            </View>
          </View>
        ))}
      </Card>
      <Card style={{ gap: space[1] }}>
        <AppText weight="semibold">{t('help.contact')}</AppText>
        <AppText>{t('help.contactBody')}</AppText>
        <AppText variant="meta" color="muted">
          {t('help.contactNote')}
        </AppText>
      </Card>
    </Screen>
  );
}
