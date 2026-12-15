import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AccessBadge, AppText, Banner, Button, Card, LoadingRows, Monogram, Screen } from '@/components';
import { useTheme } from '@/theme';

import { CapabilityList } from '../components/CapabilityList';
import { useAccount, useProviderCapabilities, useProviders } from '../hooks';
import { accountLongName, providerName } from '../names';

export function ConnectDoneScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount(id);
  const providers = useProviders();
  const a = account.data;
  const provider = a ? providers.byId.get(a.providerId) : undefined;
  const caps = useProviderCapabilities(a ? [a.providerId] : []);
  const name = providerName(provider, a?.providerId ?? '');

  const done = () => router.dismissTo('/accounts');
  const view = () => {
    router.dismissTo('/accounts');
    router.push(`/accounts/${id}`);
  };

  return (
    <Screen
      title={t('connect.doneTitle', { provider: name })}
      back={done}
      footer={
        <>
          <Button label={t('connect.doneButton')} onPress={done} />
          <Button variant="secondary" label={t('connect.viewAccount')} onPress={view} />
        </>
      }>
      {!a ? (
        <LoadingRows rows={3} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
            <Monogram provider={provider} />
            <View style={{ flex: 1, gap: 2 }}>
              <AppText weight="semibold">{accountLongName(a, provider)}</AppText>
              <AccessBadge level={a.accessLevel} />
            </View>
          </View>
          {a.accessLevel === 'CONNECTED' ? (
            <Banner
              tone="info"
              icon="shield-outline"
              body={t('accounts.gap.NEEDS_VERIFICATION')}
              action={<Button variant="secondary" compact block={false} label={t('accounts.confirmOwnership')} onPress={() => router.push(`/accounts/${a.id}/verify`)} />}
            />
          ) : null}
          <AppText color="muted">{t('connect.doneBody')}</AppText>
          <Card padded={false}>
            <CapabilityList account={a} provider={provider} providerCaps={caps.get(a.providerId)} />
          </Card>
        </>
      )}
    </Screen>
  );
}
