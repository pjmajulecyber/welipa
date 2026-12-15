import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account } from '@/api/schemas';
import { AppText, Banner, Button, Card, Divider, EmptyState, ErrorState, IconButton, LoadingRows, Screen, SectionHeader } from '@/components';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

import { AccountRow } from '../accounts/components/AccountRow';
import { useAccounts, useBalances, useProviderCapabilities, useProviders } from '../accounts/hooks';
import { useMe } from '../profile/hooks';
import { TransferRow } from '../transfers/components/TransferRow';
import { useTransfers } from '../transfers/hooks';
import { presentStatus } from '../transfers/status';
import { AttentionCard } from './components/AttentionCard';
import { BalanceSummary } from './components/BalanceSummary';
import { FirstRun } from './components/FirstRun';

export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const hide = usePrefs((s) => s.hideBalances);
  const toggleHide = usePrefs((s) => s.toggleHideBalances);

  const me = useMe();
  const providers = useProviders();
  const accountsQ = useAccounts();
  const transfersQ = useTransfers({ limit: 20 });
  const accounts = accountsQ.data;
  const caps = useProviderCapabilities((accounts ?? []).map((a) => a.providerId));
  const balances = useBalances(accounts);
  const [refreshing, setRefreshing] = useState(false);

  const accountMap = useMemo(() => new Map<string, Account>((accounts ?? []).map((a) => [a.id, a])), [accounts]);
  const transfers = transfersQ.data?.items ?? [];
  const attention = transfers.filter((tr) => presentStatus(tr.status).needsAttention);
  const recent = transfers.filter((tr) => !presentStatus(tr.status).needsAttention).slice(0, 5);

  const currencies = Array.from(new Set((accounts ?? []).map((a) => a.currency)));
  const missingCurrencies = currencies.filter((c) => !balances.totals.some((g) => g.currency === c));
  const balancesLoading = balances.states.some((s) => s.isLoading);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([balances.refreshAll(), transfersQ.refetch(), me.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  const goConnect = () => router.push('/accounts/connect');
  const goAccounts = () => router.push('/accounts');
  const goSend = () => router.push('/transfer');
  const name = me.data?.firstName;
  const isFirstRun = accountsQ.isSuccess && (accounts?.length ?? 0) === 0;

  return (
    <Screen
      title={name ? t('home.greeting', { name }) : t('home.greetingNoName')}
      headerRight={
        <IconButton icon={hide ? 'eye-off-outline' : 'eye-outline'} label={hide ? t('balance.showBalances') : t('balance.hideBalances')} selected={hide} onPress={toggleHide} />
      }
      onRefresh={onRefresh}
      refreshing={refreshing}
      footer={!isFirstRun && accountsQ.isSuccess ? <Button label={t('home.send')} icon="arrow-up" onPress={goSend} /> : undefined}>
      {attention.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <AppText variant="subheading" accessibilityRole="header">
            {t('home.needsAttention')}
          </AppText>
          {attention.map((tr) => (
            <AttentionCard key={tr.id} transfer={tr} accounts={accountMap} providers={providers.byId} onOpen={() => router.push(`/transfer/${tr.id}`)} />
          ))}
        </View>
      ) : null}

      {me.data && me.data.kycStatus !== 'APPROVED' ? (
        <Banner
          tone={me.data.kycStatus === 'REJECTED' ? 'danger' : 'info'}
          icon="id-card-outline"
          title={t(`kyc.status.${me.data.kycStatus}`)}
          body={t('kyc.banner')}
          action={<Button variant="secondary" block={false} compact label={t('kyc.bannerAction')} onPress={() => router.push('/kyc')} />}
        />
      ) : null}

      {accountsQ.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : accountsQ.isError ? (
        <ErrorState body={t('home.accountsError')} onRetry={() => void accountsQ.refetch()} />
      ) : isFirstRun ? (
        <FirstRun onConnect={goConnect} />
      ) : (
        <>
          <BalanceSummary totals={balances.totals} loading={balancesLoading} missingCurrencies={missingCurrencies} />
          {balances.anyError ? <Banner tone="neutral" body={t('state.partial')} /> : null}

          <View>
            <SectionHeader title={t('home.accounts')} actionLabel={t('home.manageAccounts')} onAction={goAccounts} />
            <Card padded={false}>
              {balances.states.map((s, i) => (
                <View key={s.account.id}>
                  {i > 0 ? <Divider inset={space[4]} /> : null}
                  <AccountRow state={s} provider={providers.byId.get(s.account.providerId)} providerCaps={caps.get(s.account.providerId)} onPress={() => router.push(`/accounts/${s.account.id}`)} />
                </View>
              ))}
            </Card>
          </View>
        </>
      )}

      {!isFirstRun ? (
        <View>
          <SectionHeader title={t('home.recent')} actionLabel={recent.length > 0 ? t('common.seeAll') : undefined} onAction={() => router.push('/activity')} />
          <Card padded={false}>
            {transfersQ.isPending ? (
              <LoadingRows rows={2} />
            ) : transfersQ.isError ? (
              <ErrorState onRetry={() => void transfersQ.refetch()} />
            ) : recent.length === 0 ? (
              <EmptyState icon="swap-horizontal" title={t('home.noRecent')} />
            ) : (
              recent.map((tr, i) => (
                <View key={tr.id}>
                  {i > 0 ? <Divider inset={space[4]} /> : null}
                  <TransferRow transfer={tr} accounts={accountMap} providers={providers.byId} onPress={() => router.push(`/transfer/${tr.id}`)} />
                </View>
              ))
            )}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}
