import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Card, Icon, Screen } from '@/components';
import { useTheme } from '@/theme';

function Point({ icon, text }: { icon: 'checkmark-circle-outline' | 'close-circle-outline'; text: string }) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
      <Icon name={icon} size={20} color={icon === 'close-circle-outline' ? 'danger' : 'success'} />
      <AppText style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

/** Plain-language privacy summary. The legal policy itself comes from the backend/website. */
export function PrivacyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  return (
    <Screen title={t('privacy.title')} back>
      <AppText color="muted">{t('privacy.intro')}</AppText>
      <Card style={{ gap: space[3] }}>
        <AppText variant="subheading" accessibilityRole="header">
          {t('privacy.neverTitle')}
        </AppText>
        <Point icon="close-circle-outline" text={t('privacy.neverPin')} />
        <Point icon="close-circle-outline" text={t('privacy.neverBank')} />
        <Point icon="close-circle-outline" text={t('privacy.neverCard')} />
      </Card>
      <Card style={{ gap: space[3] }}>
        <AppText variant="subheading" accessibilityRole="header">
          {t('privacy.keepTitle')}
        </AppText>
        <Point icon="checkmark-circle-outline" text={t('privacy.keepProfile')} />
        <Point icon="checkmark-circle-outline" text={t('privacy.keepAccounts')} />
        <Point icon="checkmark-circle-outline" text={t('privacy.keepPayments')} />
        <Point icon="checkmark-circle-outline" text={t('privacy.keepDevice')} />
      </Card>
      <AppText color="muted">{t('privacy.control')}</AppText>
      <Button label={t('privacy.permissions')} variant="secondary" onPress={() => router.push('/profile/permissions')} />
      <Button label={t('privacy.help')} variant="ghost" onPress={() => router.push('/profile/help')} />
    </Screen>
  );
}
