import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { WalletEntry } from '@/api/schemas';
import { AppText, Banner, Button, Card, Chip, Divider, EmptyState, ErrorState, ListRow, LoadingRows, MoneyText, Screen, SectionHeader } from '@/components';
import { formatRelative } from '@/lib/dates';
import { useTheme } from '@/theme';

import { WalletBalancePanel } from '../components/WalletBalancePanel';
import { useWallet, useWalletEntries } from '../hooks';

function EntryRow({ e }: { e: WalletEntry }) {
  const { t } = useTranslation();
  const state = e.status === 'PENDING' ? (e.direction === 'IN' ? t('wallet.entryPending') : t('wallet.entryHeld')) : e.status === 'RELEASED' ? t('wallet.entryReleased') : null;
  return (
    <ListRow
      title={e.description}
      subtitle={[e.counterparty, formatRelative(e.createdAt, t), state].filter(Boolean).join(' · ')}
      trailing={
        <MoneyText
          amount={e.direction === 'OUT' ? `-${e.amount}` : e.amount}
          currency={e.currency}
          signed
          color={e.status === 'PENDING' ? 'pending' : e.status === 'RELEASED' ? 'muted' : e.direction === 'IN' ? 'success' : 'ink'}
        />
      }
    />
  );
}

export function WalletScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const params = useLocalSearchParams<{ currency?: string }>();
  const wallet = useWallet();
  const w = wallet.data;
  const [currency, setCurrency] = useState<string | undefined>(params.currency);
  const balance = w ? (w.balances.find((b) => b.currency === currency) ?? w.balances[0]) : undefined;
  const entries = useWalletEntries(balance?.currency);
  const items = entries.data?.pages.flatMap((p) => p.items) ?? [];

  if (wallet.isPending) {
    return (
      <Screen title={t('wallet.title')} back>
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      </Screen>
    );
  }
  if (wallet.isError) {
    return (
      <Screen title={t('wallet.title')} back>
        <ErrorState body={t('wallet.loadError')} onRetry={() => void wallet.refetch()} />
      </Screen>
    );
  }
  if (!w) {
    return (
      <Screen title={t('wallet.title')} back>
        <Card padded={false}>
          <EmptyState icon="wallet-outline" title={t('wallet.unavailableTitle')} body={t('wallet.unavailableBody')} />
        </Card>
      </Screen>
    );
  }

  // Capabilities decide: only an ACTIVE wallet can take or send money.
  const blocked = w.status === 'ACTIVE' ? null : t('wallet.notActiveReason');
  const nothingAvailable = !balance || /^0(\.0+)?$/.test(balance.available);
  return (
    <Screen title={t('wallet.title')} back onRefresh={() => void Promise.allSettled([wallet.refetch(), entries.refetch()])}>
      {w.status === 'VERIFICATION_REQUIRED' ? (
        <Banner tone="info" icon="id-card-outline" body={t('wallet.verifyBody')} action={<Button variant="secondary" compact block={false} label={t('wallet.verifyAction')} onPress={() => router.push('/kyc')} />} />
      ) : w.status === 'RESTRICTED' ? (
        <Banner tone="danger" body={t('wallet.restrictedBody')} />
      ) : null}
      <AppText variant="meta" color="muted">
        {t('wallet.heldBy', { issuer: w.issuer })}
      </AppText>

      {w.balances.length > 1 ? (
        <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }} accessibilityLabel={t('wallet.currency')}>
          {w.balances.map((b) => (
            <Chip key={b.currency} label={b.currency} selected={b.currency === balance?.currency} onPress={() => setCurrency(b.currency)} />
          ))}
        </View>
      ) : null}

      {balance ? <WalletBalancePanel balance={balance} /> : null}

      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <Button label={t('wallet.add')} icon="add" disabled={!!blocked} onPress={() => router.push({ pathname: '/wallet/add', params: { currency: balance?.currency } })} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t('wallet.withdraw')} icon="arrow-up" variant="secondary" disabled={!!blocked || nothingAvailable} onPress={() => router.push({ pathname: '/wallet/withdraw', params: { currency: balance?.currency } })} />
        </View>
      </View>
      {blocked ? (
        <AppText variant="meta" color="muted">
          {blocked}
        </AppText>
      ) : nothingAvailable ? (
        <AppText variant="meta" color="muted">
          {t('wallet.noAvailable')}
        </AppText>
      ) : null}
      <AppText variant="meta" color="muted">
        {t('wallet.separate')}
      </AppText>

      <Card padded={false}>
        <ListRow title={t('wallet.verification')} subtitle={`${t(`wallet.tier.${w.tier}`)} · ${t(`wallet.status.${w.status}`)}`} onPress={() => router.push('/kyc')} chevron />
        <Divider inset={space[4]} />
        <ListRow title={t('wallet.limits')} subtitle={t('wallet.limitsSub')} onPress={() => router.push('/wallet/limits')} chevron />
        <Divider inset={space[4]} />
        <ListRow title={t('wallet.statement')} subtitle={t('wallet.statementSub')} onPress={() => router.push({ pathname: '/wallet/statement', params: { currency: balance?.currency } })} chevron />
      </Card>

      <SectionHeader title={t('wallet.history')} />
      {entries.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : entries.isError ? (
        <ErrorState body={t('wallet.historyError')} onRetry={() => void entries.refetch()} />
      ) : items.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="receipt-outline" title={t('wallet.history')} body={t('wallet.historyEmpty')} />
        </Card>
      ) : (
        <Card padded={false}>
          {items.map((e, i) => (
            <View key={e.id}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <EntryRow e={e} />
            </View>
          ))}
        </Card>
      )}
      {entries.hasNextPage ? <Button label={t('wallet.loadMore')} variant="ghost" loading={entries.isFetchingNextPage} onPress={() => void entries.fetchNextPage()} /> : null}
    </Screen>
  );
}
