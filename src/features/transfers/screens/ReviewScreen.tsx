import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Transfer } from '@/api/schemas';
import { AppText, Banner, Button, Card, Checkbox, Divider, ErrorState, Screen } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { useAccounts, useProviders } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { DetailRow } from '../components/DetailRow';
import { quoteSecondsLeft, useTransferDraft } from '../draft';
import { useCreateQuote, useSubmitTransfer } from '../hooks';

export function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Errors on submit after which the customer must look at a new price. */
const NEEDS_REQUOTE = new Set(['QUOTE_EXPIRED', 'QUOTE_CHANGED', 'NOT_FOUND']);

export function ReviewScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const draft = useTransferDraft();
  const { quote, previousQuote, changes } = draft;
  const accountsQ = useAccounts();
  const providers = useProviders();
  const now = useNow(1000);
  const requote = useCreateQuote();
  const [nameChecked, setNameChecked] = useState(false);

  const onCreated = useCallback(
    (transfer: Transfer) => {
      useTransferDraft.getState().reset();
      router.dismissTo('/transfer');
      router.push(`/transfer/${transfer.id}`);
    },
    [router],
  );
  const onRejected = useCallback(() => useTransferDraft.getState().rotateKey(), []);
  const { state, submit, checkNow, resetAfterRejection } = useSubmitTransfer(onCreated, onRejected);

  const source = accountsQ.data?.find((a) => a.id === quote?.sourceAccountId);
  if (!quote || !source) {
    return (
      <Screen title={t('transfer.reviewTitle')} back>
        <ErrorState onRetry={() => router.replace('/transfer')} />
      </Screen>
    );
  }

  const sourceProvider = providers.byId.get(source.providerId);
  const destProvider = providers.byId.get(quote.destination.providerId);
  const destAccount = quote.destination.accountId ? accountsQ.data?.find((a) => a.id === quote.destination.accountId) : undefined;
  const secondsLeft = quoteSecondsLeft(quote, now);
  const expired = secondsLeft <= 0;
  const busy = state.phase === 'submitting' || state.phase === 'checking' || state.phase === 'created';
  const needsNameCheck = !quote.destination.nameConfirmed && !destAccount;
  const changedSet = new Set(changes);

  const getNewPrice = async () => {
    if (!draft.destination || requote.isPending) return;
    try {
      const q = await requote.mutateAsync({ sourceAccountId: quote.sourceAccountId, destination: draft.destination, amount: quote.amount, currency: quote.currency });
      draft.setQuote(q);
      setNameChecked(false);
      if (state.phase === 'rejected') resetAfterRejection();
    } catch {
      // shown below
    }
  };

  const onSend = () => {
    if (busy || expired || (needsNameCheck && !nameChecked)) return;
    const key = draft.ensureKey();
    void submit({ idempotencyKey: key, quoteId: quote.id, note: draft.note || undefined, amount: quote.amount, currency: quote.currency });
  };

  // A definitive refusal that means the price/details must be looked at again.
  const rejection = state.phase === 'rejected' ? state.outcome.error : null;
  const mustRequote = expired || (rejection && NEEDS_REQUOTE.has(rejection.code));

  const amountText = formatMoney(quote.amount, quote.currency);
  const fmt = (v: string) => formatMoney(v, quote.currency);

  const footer =
    state.phase === 'checking' ? (
      <Button variant="secondary" label={state.retrying ? t('transfer.checkingRetrying') : t('transfer.pendingCheck')} loading={state.retrying} disabled={state.retrying} onPress={checkNow} />
    ) : mustRequote ? (
      <Button label={t('transfer.newPrice')} icon="refresh" loading={requote.isPending} onPress={() => void getNewPrice()} />
    ) : (
      <Button
        label={state.phase === 'submitting' || state.phase === 'created' ? t('transfer.sending') : t('transfer.send', { amount: fmt(quote.total) })}
        loading={state.phase === 'submitting' || state.phase === 'created'}
        disabled={busy || (needsNameCheck && !nameChecked)}
        onPress={onSend}
        testID="send-button"
      />
    );

  return (
    <Screen title={t('transfer.reviewTitle')} back={state.phase === 'submitting' || state.phase === 'created' ? undefined : true} footer={footer}>
      <AppText variant="meta" color="muted">
        {t('transfer.step', { n: 4 })}
      </AppText>

      {state.phase === 'checking' ? (
        <Banner tone="checking" title={t('transfer.checkingTitle')} body={state.outcome.error.code === 'OFFLINE' ? `${t('transfer.checkingBody')} ${t('transfer.offlineBody')}` : t('transfer.checkingBody')} />
      ) : null}
      {rejection && !NEEDS_REQUOTE.has(rejection.code) ? <Banner tone="danger" title={t('transfer.rejectedTitle')} body={errorMessage(rejection, t)} /> : null}
      {changes.length > 0 && state.phase !== 'checking' ? <Banner tone="pending" icon="alert-circle" body={t('transfer.changedBanner')} /> : null}

      <Card padded={false}>
        <DetailRow label={t('transfer.from')} value={accountName(source, sourceProvider)} sub={`${providerName(sourceProvider)} ${source.maskedIdentifier}`} />
        <Divider inset={space[4]} />
        <DetailRow
          label={t('transfer.to')}
          value={destAccount ? accountName(destAccount, destProvider) : (quote.destination.name ?? quote.destination.maskedIdentifier)}
          sub={destAccount || quote.destination.name ? `${providerName(destProvider, quote.destination.providerId)} ${quote.destination.maskedIdentifier}` : providerName(destProvider, quote.destination.providerId)}
          changed={changedSet.has('name')}
          was={previousQuote?.destination.name}
        />
        <Divider inset={space[4]} />
        <DetailRow label={t('transfer.route')} value={quote.route.replace(/-/g, '‑')} changed={changedSet.has('route')} was={previousQuote?.route} />
      </Card>

      <Card padded={false}>
        <DetailRow label={t('transfer.youSend')} value={amountText} changed={changedSet.has('amount')} was={previousQuote ? fmt(previousQuote.amount) : null} />
        <Divider inset={space[4]} />
        <DetailRow label={t('transfer.fee')} value={fmt(quote.fee)} changed={changedSet.has('fee')} was={previousQuote ? fmt(previousQuote.fee) : null} />
        <Divider inset={space[4]} />
        <DetailRow label={t('transfer.total')} value={fmt(quote.total)} strong changed={changedSet.has('total')} was={previousQuote ? fmt(previousQuote.total) : null} />
      </Card>

      {state.phase !== 'checking' ? (
        expired || (rejection && NEEDS_REQUOTE.has(rejection.code)) ? (
          <Banner tone="neutral" icon="alarm-outline" body={rejection && rejection.code !== 'QUOTE_EXPIRED' ? errorMessage(rejection, t) : t('transfer.priceExpired')} />
        ) : (
          <View accessible accessibilityLiveRegion={secondsLeft <= 10 ? 'polite' : 'none'}>
            <AppText variant="meta" color={secondsLeft <= 30 ? 'pending' : 'muted'} weight={secondsLeft <= 30 ? 'semibold' : 'regular'}>
              {t('transfer.priceValid', { time: formatCountdown(secondsLeft) })}
            </AppText>
          </View>
        )
      ) : null}
      {requote.isError ? <Banner tone="danger" body={errorMessage(requote.error, t)} /> : null}

      {needsNameCheck ? (
        <View style={{ gap: space[2] }}>
          <Banner tone="pending" icon="alert-circle" body={t('transfer.nameUnconfirmed', { provider: providerName(destProvider) })} />
          <Checkbox label={t('transfer.nameUnconfirmedCheck')} checked={nameChecked} onChange={setNameChecked} />
        </View>
      ) : null}

      <Banner tone="neutral" icon="lock-closed-outline" body={t('transfer.noPin', { provider: providerName(sourceProvider) })} />
    </Screen>
  );
}
