import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Banner, Button, Card, Divider, EmptyState, ErrorState, LoadingRows, Screen } from '@/components';
import { useTheme } from '@/theme';

import { AccountRow } from '../components/AccountRow';
import { useAccounts, useBalances, useProviderCapabilities, useProviders } from '../hooks';

export function AccountsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const providers = useProviders();
  const accountsQ = useAccounts();
  const accounts = accountsQ.data;
  const caps = useProviderCapabilities((accounts ?? []).map((a) => a.providerId));
  const balances = useBalances(accounts);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([accountsQ.refetch(), balances.refreshAll()]);
    } finally {
      setRefreshing(false);
    }
  };
  const goConnect = () => router.push('/accounts/connect');
  const empty = accountsQ.isSuccess && (accounts?.length ?? 0) === 0;

  return (
    <Screen
      title={t('accounts.title')}
      back
      onRefresh={onRefresh}
      refreshing={refreshing}
      footer={accountsQ.isSuccess && !empty ? <Button label={t('accounts.connect')} icon="add" variant="secondary" onPress={goConnect} /> : undefined}>
      {accountsQ.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      ) : accountsQ.isError ? (
        <ErrorState body={t('accounts.loadError')} onRetry={() => void accountsQ.refetch()} />
      ) : empty ? (
        <Card padded={false}>
          <EmptyState icon="wallet-outline" title={t('accounts.emptyTitle')} body={t('accounts.emptyBody')} action={{ label: t('accounts.connect'), onPress: goConnect }} />
        </Card>
      ) : (
        <>
          {balances.anyError ? <Banner tone="neutral" body={t('accounts.partial')} /> : null}
          <Card padded={false}>
            {balances.states.map((s, i) => (
              <View key={s.account.id}>
                {i > 0 ? <Divider inset={space[4]} /> : null}
                <AccountRow
                  state={s}
                  provider={providers.byId.get(s.account.providerId)}
                  providerCaps={caps.get(s.account.providerId)}
                  chevron
                  onPress={() => router.push(`/accounts/${s.account.id}`)}
                />
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
