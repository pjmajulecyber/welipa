import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useApi } from '@/api/ApiProvider';
import { AppText, Banner, Button, Card, ChoiceList, EmptyState, ErrorState, LoadingRows, Monogram, Screen, type Choice } from '@/components';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme';

import { canSend, sendGap } from '../../accounts/capabilities';
import { useAccounts, useProviderCapabilities, useProviders } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { useBeneficiaries, useSourceOptions } from '../../payments/hooks';
import { parseSourceKey, sourceKey, WALLET_NAME } from '../../payments/sources';
import { useMe } from '../../profile/hooks';
import { useWallet } from '../../wallet/hooks';
import { useTransferDraft } from '../draft';
import { usePendingSubmission } from '../hooks';
import { recoverPending } from '../submit';
import { useRecoveryNotice } from '../TransferWatcher';

export function TransferStartScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const api = useApi();
  const { source } = useLocalSearchParams<{ source?: string }>();
  const me = useMe();
  const accountsQ = useAccounts();
  const providers = useProviders();
  const accounts = accountsQ.data ?? [];
  const caps = useProviderCapabilities(accounts.map((a) => a.providerId));
  const draft = useTransferDraft();
  const wallet = useWallet();
  const beneficiaries = useBeneficiaries();
  // When the recipient was chosen first, only sources that can pay them are offered.
  const presetOptions = useSourceOptions(draft.destinationPreset ? draft.destination : null);
  const eligible = presetOptions.data ? new Set(presetOptions.data.options.map((o) => sourceKey(o.sourceKind, o.sourceId))) : null;
  const pending = usePendingSubmission();
  const notice = useRecoveryNotice();
  const [checking, setChecking] = useState(false);

  // Preselect when arriving from an account ("Send from this account").
  useEffect(() => {
    if (source && source !== useTransferDraft.getState().sourceAccountId) useTransferDraft.getState().setSource(source, 'ACCOUNT');
  }, [source]);

  const notForRecipient = t('transfer.cantPayRecipient');
  const accountChoices: Choice<string>[] = accounts.map((a) => {
    const provider = providers.byId.get(a.providerId);
    const key = sourceKey('ACCOUNT', a.id);
    const ok = canSend(a) && provider?.available !== false;
    const gap = ok ? null : sendGap(a, caps.get(a.providerId), provider);
    const reason = gap ? t(`accounts.gap.${gap}`, { provider: providerName(provider) }) : eligible && !eligible.has(key) ? notForRecipient : undefined;
    return {
      value: key,
      label: accountName(a, provider),
      description: `${providerName(provider, a.providerId)} ${a.maskedIdentifier}`,
      disabled: !!reason,
      disabledReason: reason,
      leading: <Monogram provider={provider} size={36} />,
    };
  });
  // The Welipa Wallet is a source only when the backend reports one, one row per currency.
  const walletChoices: Choice<string>[] = (wallet.data?.balances ?? []).map((b) => {
    const key = sourceKey('WALLET', b.walletId);
    const reason = wallet.data?.status !== 'ACTIVE' ? t('wallet.notActiveReason') : eligible && !eligible.has(key) ? notForRecipient : undefined;
    return {
      value: key,
      label: wallet.data && wallet.data.balances.length > 1 ? `${WALLET_NAME} · ${b.currency}` : WALLET_NAME,
      description: t('wallet.heldBy', { issuer: wallet.data?.issuer ?? '' }),
      disabled: !!reason,
      disabledReason: reason,
    };
  });
  const choices = [...walletChoices, ...accountChoices];
  const anySendable = choices.some((c) => !c.disabled);
  const kycOk = me.data?.kycStatus === 'APPROVED';
  const selectedKey = draft.sourceAccountId ? sourceKey(draft.sourceKind, draft.sourceAccountId) : null;
  const selected = choices.find((c) => c.value === selectedKey && !c.disabled);
  const preset = draft.destinationPreset ? draft.destination : null;
  const presetBeneficiary = preset?.type === 'BENEFICIARY' ? beneficiaries.data?.find((b) => b.id === preset.beneficiaryId) : undefined;
  const presetName = presetBeneficiary ? (presetBeneficiary.name ?? presetBeneficiary.maskedIdentifier) : preset?.type === 'WELIPA_USER' ? preset.handle : null;
  const onPick = (key: string) => {
    const s = parseSourceKey(key);
    if (s) draft.setSource(s.id, s.kind);
  };
  const unresolved = pending.data && !pending.data.transferId ? pending.data : null;

  const checkNow = async () => {
    setChecking(true);
    try {
      const outcome = await recoverPending(api);
      if (outcome?.kind === 'created') {
        notice.set('sent', outcome.transfer.id);
      } else if (outcome?.kind === 'rejected') notice.set('notSent');
    } finally {
      setChecking(false);
      await pending.refetch();
    }
  };

  const blocked = !!unresolved;
  return (
    <Screen
      title={t('transfer.title')}
      back
      onRefresh={() => void Promise.allSettled([accountsQ.refetch(), pending.refetch(), me.refetch()])}
      footer={
        accountsQ.isSuccess && anySendable ? (
          <Button label={t('common.continue')} disabled={!selected || !kycOk || blocked} onPress={() => router.push(preset ? '/transfer/amount' : '/transfer/destination')} />
        ) : undefined
      }>
      {notice.notice === 'sent' ? (
        <Banner
          tone="info"
          body={t('transfer.recoveredSent')}
          action={
            notice.transferId ? (
              <Button
                variant="secondary"
                compact
                block={false}
                label={t('transfer.pendingOpen')}
                onPress={() => {
                  const id = notice.transferId;
                  notice.set(null);
                  if (id) router.push(`/transfer/${id}`);
                }}
              />
            ) : undefined
          }
        />
      ) : notice.notice === 'notSent' ? (
        <Banner tone="neutral" body={t('transfer.recoveredNotSent')} />
      ) : null}

      {unresolved ? (
        <Banner
          tone="checking"
          title={t('transfer.pendingTitle')}
          body={t('transfer.pendingBody', { amount: formatMoney(unresolved.amount, unresolved.currency) })}
          action={<Button variant="secondary" compact block={false} label={t('transfer.pendingCheck')} loading={checking} onPress={() => void checkNow()} />}
        />
      ) : null}

      {me.data && !kycOk ? (
        <Banner
          tone={me.data.kycStatus === 'REJECTED' ? 'danger' : 'info'}
          icon="id-card-outline"
          body={t('transfer.kycNeeded')}
          action={<Button variant="secondary" compact block={false} label={t('transfer.kycAction')} onPress={() => router.push('/kyc')} />}
        />
      ) : null}

      <AppText color="muted">{t('transfer.intro')}</AppText>
      {presetName ? (
        <Banner
          tone="info"
          icon="person-outline"
          body={t('transfer.sendingTo', { name: presetName })}
          action={<Button variant="secondary" compact block={false} label={t('transfer.changeRecipient')} onPress={() => draft.reset()} />}
        />
      ) : null}

      {accountsQ.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : accountsQ.isError ? (
        <ErrorState body={t('accounts.loadError')} onRetry={() => void accountsQ.refetch()} />
      ) : accounts.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="wallet-outline" title={t('accounts.emptyTitle')} body={t('accounts.emptyBody')} action={{ label: t('transfer.connectFirst'), onPress: () => router.push('/accounts/connect') }} />
        </Card>
      ) : (
        <View style={{ gap: space[2] }}>
          <AppText variant="meta" color="muted">
            {t('transfer.step', { n: 1 })}
          </AppText>
          <AppText variant="subheading" accessibilityRole="header">
            {t('transfer.fromTitle')}
          </AppText>
          {!anySendable ? <Banner tone="neutral" title={t('transfer.noSendable')} body={t('transfer.noSendableBody')} /> : null}
          <ChoiceList label={t('transfer.fromTitle')} value={selectedKey} onChange={onPick} choices={choices} />
        </View>
      )}
    </Screen>
  );
}
