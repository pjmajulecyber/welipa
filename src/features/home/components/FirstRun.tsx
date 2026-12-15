import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Card } from '@/components';
import { useTheme } from '@/theme';

export function FirstRun({ onConnect }: { onConnect: () => void }) {
  const { t } = useTranslation();
  const { space, colors, radius } = useTheme();
  const steps = [t('home.firstRunStep1'), t('home.firstRunStep2'), t('home.firstRunStep3')];
  return (
    <Card style={{ gap: space[4] }}>
      <AppText variant="heading" accessibilityRole="header">
        {t('home.firstRunTitle')}
      </AppText>
      <AppText>{t('home.firstRunBody')}</AppText>
      <View style={{ gap: space[3] }}>
        {steps.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
            <View style={{ width: 28, height: 28, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <AppText variant="meta" weight="bold" color="primary">
                {i + 1}
              </AppText>
            </View>
            <AppText style={{ flex: 1 }}>{s}</AppText>
          </View>
        ))}
      </View>
      <Button label={t('home.connectAccount')} icon="add" onPress={onConnect} />
    </Card>
  );
}
