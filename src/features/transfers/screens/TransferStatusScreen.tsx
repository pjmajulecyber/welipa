import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import type { Transfer } from '@/api/schemas';
import { AppText, Banner, Button, Card, ConfirmDialog, Divider, ErrorState, Icon, IconButton, LoadingRows, MoneyText, Screen, SectionHeader } from '@/components';
import { TONE_COLORS } from '@/components/StatusBadge';
import { formatDate, formatTime } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { receiptHtml, shareReceipt } from '../../activity/receipt';
import { accountName, providerName } from '../../accounts/names';
import { approverName, sourceName as sourceDisplayName, useSourceLookup } from '../../payments/sources';
import { ConfirmPaymentModal } from '../components/ConfirmPaymentModal';
import { DetailRow } from '../components/DetailRow';
import { Timeline } from '../components/Timeline';
import { useAuthorizeTransfer, useCancelTransfer, useTransfer } from '../hooks';
import { destinationName } from '../names';
import { presentStatus, statusLabelKey } from '../status';
import { formatCountdown } from './ReviewScreen';

export function TransferStatusScreen({ context = 'send' }: { context?: 'send' | 'activity' }) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useTransfer(id);
  if (!q.data) {
    return (
      <Screen title={t('transfer.statusTitle')} back>
        {q.isError ? <ErrorState body={t('transfer.loadError')} onRetry={() => void q.refetch()} /> : <LoadingRows rows={4} />}
      </Screen>
    );
  }
  return <TransferStatus transfer={q.data} refetch={() => void q.refetch()} loadError={q.isError ? q.error : null} context={context} />;
}

function TransferStatus({ transfer: tr, refetch, loadError, context }: { transfer: Transfer; refetch: () => void; loadError: unknown; context: 'send' | 'activity' }) {
  const { t } = useTranslation();
  const { colors, space, radius } = useTheme();
  const router = useRouter();
  const lookup = useSourceLookup();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const authorize = useAuthorizeTransfer();
  const cancel = useCancelTransfer();
  const now = useNow(1000);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const p = presentStatus(tr.status);
  const tone = TONE_COLORS[p.tone];
  const accounts = lookup.accounts;
  const providers = { byId: lookup.providers };
  const source = tr.sourceKind === 'ACCOUNT' ? accounts.get(tr.sourceAccountId) : undefined;
  const sourceProvider = providers.byId.get(tr.sourceProviderId);
  const destProvider = providers.byId.get(tr.destination.providerId);
  // Who approves / processes on the paying side: the provider, Welipa (wallet) or the card issuer.
  const sourceName = tr.sourceKind === 'ACCOUNT' ? providerName(sourceProvider, tr.sourceProviderId) : approverName(tr, lookup);
  const fromName = sourceDisplayName(tr, lookup);
  const isIn = tr.direction === 'IN';
  // Who we're waiting on: the sender's provider until it has processed, then the receiver's.
  const waitingOn = p.key === 'awaitingApproval' ? sourceName : providerName(destProvider, tr.destination.providerId);
  const fmt = (v: string) => formatMoney(v, tr.currency);
  const authLeft = tr.authorization ? Math.max(0, Math.ceil((Date.parse(tr.authorization.expiresAt) - now) / 1000)) : 0;
  const promptSent = authorize.isSuccess;

  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptError, setReceiptError] = useState(false);
  const onReceipt = async () => {
    setReceiptBusy(true);
    setReceiptError(false);
    try {
      const from = isIn ? (tr.sender?.name ?? tr.sender?.maskedIdentifier ?? '') : source ? `${accountName(source, sourceProvider)} (${sourceName} ${source.maskedIdentifier})` : fromName;
      const to = `${destinationName(tr, accounts, providers.byId)} (${providerName(destProvider, tr.destination.providerId)} ${tr.destination.maskedIdentifier})`;
      await shareReceipt(
        receiptHtml(
          tr,
          {
            from,
            to,
            providerName: sourceName,
            walletIssuer: lookup.wallet?.issuer,
          },
          t,
        ),
        tr.reference,
      );
    } catch {
      setReceiptError(true);
    } finally {
      setReceiptBusy(false);
    }
  };

  const copy = async (value: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(value);
  };

  const done = () => router.dismissTo('/');

  return (
    <Screen
      title={context === 'activity' ? t('activity.detailTitle') : t('transfer.statusTitle')}
      back
      onRefresh={refetch}
      refreshing={false}
      footer={context === 'send' ? <Button label={t('transfer.done')} variant={p.terminal ? 'primary' : 'secondary'} onPress={done} /> : undefined}>
      {/* Status header: icon + words, never colour alone. */}
      <Card style={{ gap: space[3], alignItems: 'flex-start' }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[2],
            paddingHorizontal: space[3],
            paddingVertical: space[1],
            borderRadius: radius.pill,
            backgroundColor: colors[tone.bg],
          }}>
          <Icon name={p.icon} size={20} color={tone.fg} />
          <AppText weight="semibold" color={tone.fg} accessibilityRole="header" accessibilityLiveRegion="polite">
            {t(statusLabelKey(tr.status).label)}
          </AppText>
        </View>
        <MoneyText amount={tr.amount} currency={tr.currency} variant="amountLarge" />
        <AppText color="muted">
          {t('transfer.to')} {destinationName(tr, accounts, providers.byId)}
        </AppText>
        <AppText>{t(statusLabelKey(tr.status).hint, { provider: waitingOn })}</AppText>
        {p.moneyArrived ? <AppText weight="semibold">{t('transfer.arrived')}</AppText> : null}
        {tr.failureReason && (p.key === 'notCompleted' || p.key === 'reversed' || p.key === 'reversalPending') ? <AppText color="muted">{tr.failureReason}</AppText> : null}
      </Card>

      {loadError ? <Banner tone="neutral" body={errorMessage(loadError, t)} /> : null}

      {tr.status === 'AWAITING_AUTHORIZATION' && tr.authorization ? (
        <Card style={{ gap: space[3] }}>
          <AppText variant="subheading" accessibilityRole="header">
            {t('transfer.approveTitle')}
          </AppText>
          <AppText>
            {t(`transfer.approve.${tr.authorization.method}`, {
              provider: sourceName,
            })}
          </AppText>
          <AppText variant="meta" color={authLeft <= 60 ? 'pending' : 'muted'} weight={authLeft <= 60 ? 'semibold' : 'regular'}>
            {t('transfer.approveBy', { time: formatCountdown(authLeft) })}
          </AppText>
          {promptSent ? (
            <Banner tone="pending" icon="phone-portrait-outline" body={tr.authorization.method === 'IN_APP' ? t('transfer.confirmedWait') : t('transfer.promptSent')} />
          ) : tr.authorization.method === 'IN_APP' ? (
            <Button
              label={t('transfer.confirmPay', { amount: fmt(tr.total) })}
              icon="lock-closed-outline"
              loading={authorize.isPending}
              disabled={authorize.isPending || authLeft === 0}
              onPress={() => setConfirmOpen(true)}
            />
          ) : tr.authorization.method === 'CARD_3DS' ? (
            <Button
              label={t('transfer.continueToIssuer', { issuer: sourceName })}
              icon="card-outline"
              loading={authorize.isPending}
              disabled={authorize.isPending || authLeft === 0}
              onPress={() => authorize.mutate(tr.id)}
            />
          ) : (
            <Button label={t('transfer.sendPrompt')} icon="phone-portrait-outline" loading={authorize.isPending} disabled={authorize.isPending || authLeft === 0} onPress={() => authorize.mutate(tr.id)} />
          )}
          {authorize.isError ? <Banner tone="danger" body={errorMessage(authorize.error, t)} /> : null}
        </Card>
      ) : null}

      {tr.cancellable ? <Button variant="ghost" label={t('transfer.cancel')} onPress={() => setConfirmCancel(true)} /> : null}
      {cancel.isError ? <Banner tone="danger" body={errorMessage(cancel.error, t)} /> : null}

      <View>
        <SectionHeader title={t('transfer.details')} />
        <Card padded={false}>
          <DetailRow
            label={t('transfer.from')}
            value={isIn ? (tr.sender?.name ?? tr.sender?.maskedIdentifier ?? '—') : source ? accountName(source, sourceProvider) : fromName}
            sub={isIn ? (tr.sender?.maskedIdentifier ?? null) : source ? `${sourceName} ${source.maskedIdentifier}` : null}
          />
          <Divider inset={space[4]} />
          <DetailRow label={t('receipt.type')} value={t(`activity.kind.${tr.kind}`)} />
          <Divider inset={space[4]} />
          <DetailRow
            label={t('transfer.to')}
            value={destinationName(tr, accounts, providers.byId)}
            sub={tr.destination.accountId || tr.destination.name ? `${providerName(destProvider, tr.destination.providerId)} ${tr.destination.maskedIdentifier}` : providerName(destProvider, tr.destination.providerId)}
          />
          <Divider inset={space[4]} />
          <DetailRow label={t('transfer.youSend')} value={fmt(tr.amount)} />
          <Divider inset={space[4]} />
          <DetailRow label={t('transfer.fee')} value={fmt(tr.fee)} />
          <Divider inset={space[4]} />
          <DetailRow label={t('transfer.total')} value={fmt(tr.total)} strong />
          {tr.note ? (
            <>
              <Divider inset={space[4]} />
              <DetailRow label={t('transfer.noteLabel')} value={tr.note} />
            </>
          ) : null}
          <Divider inset={space[4]} />
          <RefRow label={t('transfer.reference')} value={tr.reference} copied={copied === tr.reference} onCopy={() => void copy(tr.reference)} />
          {tr.providerReference ? (
            <>
              <Divider inset={space[4]} />
              <RefRow label={t('transfer.providerRef', { provider: sourceName })} value={tr.providerReference} copied={copied === tr.providerReference} onCopy={() => void copy(tr.providerReference ?? '')} />
            </>
          ) : null}
          <Divider inset={space[4]} />
          <DetailRow label={t('activity.date')} value={`${formatDate(new Date(tr.createdAt), t)}, ${formatTime(new Date(tr.createdAt))}`} />
        </Card>
      </View>

      {p.moneyArrived || tr.disputable ? (
        <View style={{ gap: space[2] }}>
          {p.moneyArrived ? <Button variant="secondary" icon="share-outline" label={t('activity.receipt')} loading={receiptBusy} onPress={() => void onReceipt()} /> : null}
          {receiptError ? <Banner tone="danger" body={t('receipt.error')} /> : null}
          {p.moneyArrived && Platform.OS === 'web' ? (
            <AppText variant="meta" color="muted">
              {t('receipt.webHint')}
            </AppText>
          ) : null}
          {tr.disputable ? <Button variant="ghost" icon="flag-outline" label={t('activity.report')} onPress={() => router.push(`/activity/${tr.id}/report`)} /> : null}
        </View>
      ) : null}

      <View>
        <SectionHeader title={t('transfer.timeline')} />
        <Card padded={false}>
          <Timeline events={tr.timeline} />
        </Card>
      </View>

      {confirmOpen ? (
        <ConfirmPaymentModal
          visible
          summary={t('transfer.confirmSummary', {
            amount: fmt(tr.total),
            to: destinationName(tr, accounts, providers.byId),
          })}
          onCancel={() => setConfirmOpen(false)}
          onConfirmed={() => {
            setConfirmOpen(false);
            authorize.mutate(tr.id);
          }}
        />
      ) : null}
      <ConfirmDialog
        visible={confirmCancel}
        title={t('transfer.cancelTitle')}
        body={t('transfer.cancelBody')}
        confirmLabel={t('transfer.cancelConfirm')}
        cancelLabel={t('transfer.keep')}
        destructive
        loading={cancel.isPending}
        onConfirm={() => cancel.mutate(tr.id, { onSettled: () => setConfirmCancel(false) })}
        onCancel={() => setConfirmCancel(false)}
      />
    </Screen>
  );
}

function RefRow({ label, value, copied, onCopy }: { label: string; value: string; copied: boolean; onCopy: () => void }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[2],
        paddingLeft: space[4],
        paddingRight: space[2],
        paddingVertical: space[1],
      }}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText color="muted">{label}</AppText>
        <AppText weight="semibold" selectable tabular>
          {value}
        </AppText>
        {copied ? (
          <AppText variant="meta" color="success" accessibilityLiveRegion="polite">
            {t('common.copied')}
          </AppText>
        ) : null}
      </View>
      <IconButton icon={copied ? 'checkmark' : 'copy-outline'} label={`${t('transfer.copyRef')}: ${label}`} onPress={onCopy} />
    </View>
  );
}
