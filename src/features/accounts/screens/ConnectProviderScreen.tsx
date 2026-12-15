import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Provider } from '@/api/schemas';
import { AppText, Button, Card, Chip, ChoiceList, ErrorState, LoadingRows, Screen } from '@/components';
import { noBreak } from '@/lib/text';
import { useTheme } from '@/theme';

import { useConnectDraft } from '../connectDraft';
import { useAccounts, useProviders } from '../hooks';

export function ConnectProviderScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const providers = useProviders();
  const accounts = useAccounts();
  const providerId = useConnectDraft((s) => s.providerId);
  const setProvider = useConnectDraft((s) => s.setProvider);

  const tz = (providers.data ?? []).filter((p) => p.country === 'TZ');
  const connected = new Set((accounts.data ?? []).map((a) => a.providerId));
  const choices = (kind: Provider['kind']) =>
    tz
      .filter((p) => p.kind === kind)
      .map((p) => ({
        value: p.id,
        label: noBreak(p.name),
        description: connected.has(p.id) ? t('connect.alreadyConnected') : undefined,
        disabled: !p.available,
        disabledReason: t('connect.providerDown'),
      }));
  const selected = tz.find((p) => p.id === providerId && p.available);

  return (
    <Screen
      title={t('connect.title')}
      back
      footer={<Button label={t('common.continue')} disabled={!selected} onPress={() => router.push('/accounts/connect/details')} />}>
      <AppText variant="meta" color="muted">
        {t('connect.step', { n: 1 })}
      </AppText>
      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('connect.country')}</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          <Chip label={t('phone.countries.TZ')} selected onPress={() => undefined} />
        </View>
        <AppText variant="meta" color="muted">
          {t('connect.countryNote')}
        </AppText>
      </View>
      {providers.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      ) : providers.isError ? (
        <ErrorState onRetry={() => void providers.refetch()} />
      ) : (
        (['MOBILE_MONEY', 'BANK'] as const).map((kind) => (
          <View key={kind} style={{ gap: space[2] }}>
            <AppText variant="subheading" accessibilityRole="header">
              {kind === 'BANK' ? t('connect.bank') : t('connect.mobileMoney')}
            </AppText>
            <ChoiceList label={kind === 'BANK' ? t('connect.bank') : t('connect.mobileMoney')} value={providerId} onChange={setProvider} choices={choices(kind)} />
          </View>
        ))
      )}
    </Screen>
  );
}
