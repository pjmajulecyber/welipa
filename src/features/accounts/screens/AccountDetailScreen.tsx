import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account, AccountTransaction } from '@/api/schemas';
import {
  AccessBadge,
  AppText,
  Banner,
  Button,
  Card,
  ConfirmDialog,
  Divider,
  EmptyState,
  ErrorState,
  ListRow,
  LoadingRows,
  Monogram,
  MoneyText,
  Screen,
  SectionHeader,
  TextField,
} from '@/components';
import { formatDate, formatTime } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { toDecimal } from '@/lib/money';
import { useTheme } from '@/theme';

import { canSend, capabilityGap, sendGap } from '../capabilities';
import { AccessSteps } from '../components/AccessSteps';
import { BalanceNote, useBalanceView } from '../components/BalanceLine';
import { CapabilityList } from '../components/CapabilityList';
import { useAccount, useAccountTransactions, useBalance, useDisconnect, useProviderCapabilities, useProviders, useSetAlias, useSetDefault } from '../hooks';
import { accountLongName, accountName, providerName } from '../names';

export function AccountDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const accountQ = useAccount(id);
  if (accountQ.isPending) {
    return (
      <Screen title={t('accounts.detailTitle')} back>
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      </Screen>
    );
  }
  if (!accountQ.data) {
    return (
      <Screen title={t('accounts.detailTitle')} back>
        <ErrorState body={t('accounts.notFound')} onRetry={() => void accountQ.refetch()} />
      </Screen>
    );
  }
  return <AccountDetail account={accountQ.data} refetch={() => accountQ.refetch()} />;
}

function AccountDetail({ account: a, refetch }: { account: Account; refetch: () => Promise<unknown> }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const providers = useProviders();
  const provider = providers.byId.get(a.providerId);
  const caps = useProviderCapabilities([a.providerId]);
  const providerCaps = caps.get(a.providerId);
  const { q: balanceQ, refresh } = useBalance(a);
  const balanceGap = capabilityGap(a, 'BALANCE_INQUIRY', providerCaps, null);
  const historyGap = capabilityGap(a, 'TRANSACTION_HISTORY', providerCaps, null);
  const txQ = useAccountTransactions(a, !historyGap);
  const setAlias = useSetAlias();
  const setDefault = useSetDefault();
  const disconnect = useDisconnect();
  const [editingAlias, setEditingAlias] = useState(false);
  const [alias, setAliasText] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const view = useBalanceView(
    { account: a, balance: refresh.data ?? balanceQ.data, isLoading: !balanceGap && balanceQ.isPending, isError: balanceQ.isError, isRefreshing: refresh.isPending },
    provider,
    providerCaps,
  );

  const name = providerName(provider, a.providerId);
  const sendable = canSend(a) && !!provider?.available;
  const sendReason = sendable ? null : sendGap(a, providerCaps, provider);

  const onRefreshAll = async () => {
    await Promise.allSettled([refetch(), balanceGap ? Promise.resolve() : refresh.mutateAsync(), historyGap ? Promise.resolve() : txQ.refetch()]);
  };

  const saveAlias = async () => {
    try {
      await setAlias.mutateAsync({ id: a.id, alias: alias.trim() || null });
      setEditingAlias(false);
      setNotice(t('accounts.aliasSaved'));
    } catch {
      // shown below
    }
  };

  const onDisconnect = async () => {
    try {
      await disconnect.mutateAsync(a.id);
      setConfirmDisconnect(false);
      router.back();
    } catch {
      setConfirmDisconnect(false);
    }
  };

  return (
    <Screen title={accountName(a, provider)} back onRefresh={() => void onRefreshAll()}>
      {/* Header */}
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
        <Monogram provider={provider} size={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText weight="semibold">{accountLongName(a, provider)}</AppText>
          {a.holderName ? (
            <AppText variant="meta" color="muted">
              {t('accounts.holder', { name: a.holderName })}
            </AppText>
          ) : null}
          <AccessBadge level={a.accessLevel} />
          {a.isDefault ? (
            <AppText variant="meta" color="muted">
              {t('accounts.isDefault')}
            </AppText>
          ) : null}
        </View>
      </View>

      {notice ? <Banner tone="success" body={notice} /> : null}

      {/* Balance */}
      <Card style={{ gap: space[2] }}>
        <AppText variant="meta" color="muted">
          {t('accounts.balance')}
        </AppText>
        {view.kind === 'amount' ? <MoneyText variant="amountLarge" amount={view.amount} currency={view.currency} respectHide color={view.stale ? 'muted' : 'ink'} /> : null}
        <BalanceNote view={view} />
        {!balanceGap ? (
          <Button
            variant="secondary"
            compact
            block={false}
            icon="refresh"
            label={refresh.isPending ? t('accounts.checking', { provider: name }) : t('accounts.refreshBalance')}
            loading={refresh.isPending}
            disabled={refresh.isPending}
            onPress={() => refresh.mutate()}
          />
        ) : null}
        {refresh.isError ? (
          <AppText variant="meta" color="danger">
            {errorMessage(refresh.error, t)}
          </AppText>
        ) : null}
      </Card>

      {a.accessLevel === 'CONNECTED' ? (
        <Banner
          tone="info"
          icon="shield-outline"
          body={t('accounts.gap.NEEDS_VERIFICATION')}
          action={<Button variant="secondary" compact block={false} label={t('accounts.confirmOwnership')} onPress={() => router.push(`/accounts/${a.id}/verify`)} />}
        />
      ) : null}

      {sendable ? (
        <Button label={t('accounts.sendFrom')} icon="arrow-up" onPress={() => router.push({ pathname: '/transfer', params: { source: a.id } })} />
      ) : sendReason ? (
        <AppText variant="meta" color="muted">
          {t('accounts.sendNotAvailable', { reason: t(`accounts.gap.${sendReason}`, { provider: name }) })}
        </AppText>
      ) : null}

      {/* Access */}
      <View>
        <SectionHeader title={t('accounts.access')} />
        <Card padded={false}>
          <AccessSteps level={a.accessLevel} />
        </Card>
      </View>

      {/* Capabilities */}
      <View>
        <SectionHeader title={t('accounts.whatItCanDo')} />
        <Card padded={false}>
          <CapabilityList account={a} provider={provider} providerCaps={providerCaps} />
        </Card>
      </View>

      {/* History */}
      <View>
        <SectionHeader title={t('accounts.history')} />
        <Card padded={false}>
          {historyGap ? (
            <View style={{ padding: space[4] }}>
              <AppText color="muted">{t(`accounts.gap.${historyGap}`, { provider: name })}</AppText>
            </View>
          ) : txQ.isPending ? (
            <LoadingRows rows={3} />
          ) : txQ.isError ? (
            <ErrorState body={t('accounts.historyError', { provider: name })} onRetry={() => void txQ.refetch()} />
          ) : (txQ.data?.items.length ?? 0) === 0 ? (
            <EmptyState icon="list-outline" title={t('accounts.historyEmpty')} />
          ) : (
            txQ.data?.items.slice(0, 10).map((tx, i) => (
              <View key={tx.id}>
                {i > 0 ? <Divider inset={space[4]} /> : null}
                <HistoryRow tx={tx} />
              </View>
            ))
          )}
        </Card>
      </View>

      {/* Settings */}
      <View>
        <SectionHeader title={t('accounts.settings')} />
        <Card padded={false}>
          {editingAlias ? (
            <View style={{ padding: space[4], gap: space[3] }}>
              <TextField label={t('accounts.alias')} value={alias} onChangeText={setAliasText} maxLength={30} helper={t('accounts.aliasHelper')} autoFocus error={setAlias.isError ? errorMessage(setAlias.error, t) : null} />
              <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
                <Button block={false} compact label={t('accounts.saveAlias')} loading={setAlias.isPending} onPress={() => void saveAlias()} />
                <Button block={false} compact variant="ghost" label={t('common.cancel')} onPress={() => setEditingAlias(false)} />
              </View>
            </View>
          ) : (
            <ListRow
              title={t('accounts.alias')}
              subtitle={a.alias ?? t('accounts.aliasNone')}
              chevron
              accessibilityLabel={`${t('accounts.editAlias')}. ${a.alias ?? t('accounts.aliasNone')}`}
              onPress={() => {
                setAliasText(a.alias ?? '');
                setEditingAlias(true);
                setNotice(null);
              }}
            />
          )}
          <Divider inset={space[4]} />
          <ListRow
            title={t('accounts.default')}
            subtitle={a.isDefault ? t('accounts.isDefault') : t('accounts.defaultHint')}
            trailing={
              a.isDefault ? null : (
                <Button
                  block={false}
                  compact
                  variant="secondary"
                  label={t('accounts.setDefault')}
                  loading={setDefault.isPending}
                  onPress={() => setDefault.mutate(a.id, { onSuccess: () => setNotice(t('accounts.defaultSet')) })}
                />
              )
            }
          />
          <Divider inset={space[4]} />
          <ListRow
            title={t('accounts.permissions')}
            subtitle={a.consentExpiresAt ? t('accounts.consentUntil', { date: formatDate(new Date(a.consentExpiresAt), t) }) : undefined}
            chevron
            onPress={() => router.push(`/accounts/${a.id}/permissions`)}
          />
        </Card>
      </View>

      {disconnect.isError ? <Banner tone="danger" body={errorMessage(disconnect.error, t)} /> : null}
      <Button variant="danger" icon="unlink-outline" label={t('accounts.disconnect')} onPress={() => setConfirmDisconnect(true)} />

      <ConfirmDialog
        visible={confirmDisconnect}
        title={t('accounts.disconnectTitle')}
        body={t('accounts.disconnectBody', { name: accountLongName(a, provider), provider: name })}
        confirmLabel={t('accounts.disconnectConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={disconnect.isPending}
        onConfirm={() => void onDisconnect()}
        onCancel={() => setConfirmDisconnect(false)}
      />
    </Screen>
  );
}

function HistoryRow({ tx }: { tx: AccountTransaction }) {
  const { t } = useTranslation();
  const amount = tx.direction === 'OUT' ? toDecimal(tx.amount).negated() : toDecimal(tx.amount);
  const when = new Date(tx.postedAt);
  return (
    <ListRow
      title={tx.counterparty ?? tx.description}
      subtitle={`${tx.direction === 'IN' ? t('accounts.in') : t('accounts.out')} · ${formatDate(when, t)}, ${formatTime(when)}`}
      trailing={<MoneyText amount={amount} currency={tx.currency} signed respectHide variant="body" weight="semibold" color={tx.direction === 'IN' ? 'success' : 'ink'} />}
    />
  );
}
