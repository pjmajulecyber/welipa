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

import { accountName, providerName } from '../../accounts/names';
import { useSaveBeneficiary } from '../../payments/hooks';
import { sourceName, useSourceLookup, WALLET_NAME } from '../../payments/sources';
import { DetailRow } from '../components/DetailRow';
import { FLOW_HOME, quoteSecondsLeft, useTransferDraft } from '../draft';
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
  const lookup = useSourceLookup();
  const now = useNow(1000);
  const requote = useCreateQuote();
  const saveBeneficiary = useSaveBeneficiary();
  const [nameChecked, setNameChecked] = useState(false);
  const [saveRecipient, setSaveRecipient] = useState(false);

  const onCreated = useCallback(
    (transfer: Transfer) => {
      const d = useTransferDraft.getState();
      // Saving the recipient is a convenience; it never blocks or changes the payment.
      if (saveRecipient && d.destination && (d.destination.type === 'RECIPIENT' || d.destination.type === 'WELIPA_USER')) {
        saveBeneficiary.mutate({ destination: d.destination, name: transfer.destination.name });
      }
      const home = FLOW_HOME[d.flow];
      d.reset();
      router.dismissTo(home);
      router.push(`/transfer/${transfer.id}`);
    },
    [router, saveRecipient, saveBeneficiary],
  );
  const onRejected = useCallback(() => useTransferDraft.getState().rotateKey(), []);
  const { state, submit, checkNow, resetAfterRejection } = useSubmitTransfer(onCreated, onRejected);

  const sourceKnown =
    !!quote &&
    (quote.sourceKind === 'WALLET' ? !!lookup.wallet : quote.sourceKind === 'CARD' ? lookup.cards.has(quote.sourceAccountId) : lookup.accounts.has(quote.sourceAccountId));
  if (!quote || !sourceKnown) {
    return (
      <Screen title={t('transfer.reviewTitle')} back>
        <ErrorState onRetry={() => router.replace('/transfer')} />
      </Screen>
    );
  }

  const sourceAccount = quote.sourceKind === 'ACCOUNT' ? lookup.accounts.get(quote.sourceAccountId) : undefined;
  const sourceProvider = sourceAccount ? lookup.providers.get(sourceAccount.providerId) : undefined;
  const card = quote.sourceKind === 'CARD' ? lookup.cards.get(quote.sourceAccountId) : undefined;
  const fromName = sourceName({ sourceKind: quote.sourceKind, sourceAccountId: quote.sourceAccountId, sourceProviderId: sourceAccount?.providerId ?? '' }, lookup);
  const fromSub = sourceAccount ? `${providerName(sourceProvider)} ${sourceAccount.maskedIdentifier}` : quote.sourceKind === 'WALLET' ? t('wallet.heldBy', { issuer: lookup.wallet?.issuer ?? '' }) : card ? t(`cards.funding.${card.funding}`) : undefined;
  const dest = quote.destination;
  const destProvider = lookup.providers.get(dest.providerId);
  const destAccount = dest.accountId ? lookup.accounts.get(dest.accountId) : undefined;
  const toName =
    dest.type === 'WALLET' ? WALLET_NAME : destAccount ? accountName(destAccount, destProvider) : (dest.merchant?.name ?? dest.name ?? dest.maskedIdentifier);
  const toSub =
    dest.type === 'WALLET'
      ? null
      : dest.type === 'MERCHANT'
        ? [dest.maskedIdentifier, dest.paymentReference ? t('pay.reference', { ref: dest.paymentReference }) : null].filter(Boolean).join(' · ')
        : dest.type === 'WELIPA_USER'
          ? `Welipa ${dest.maskedIdentifier}`
          : destAccount || dest.name
            ? `${providerName(destProvider, dest.providerId)} ${dest.maskedIdentifier}`
            : providerName(destProvider, dest.providerId);
  const canSaveRecipient = (draft.destination?.type === 'RECIPIENT' || draft.destination?.type === 'WELIPA_USER') && draft.flow === 'send';
  const secondsLeft = quoteSecondsLeft(quote, now);
  const expired = secondsLeft <= 0;
  const busy = state.phase === 'submitting' || state.phase === 'checking' || state.phase === 'created';
  const needsNameCheck = !dest.nameConfirmed && !destAccount;
  const stepTotal = draft.flow === 'send' ? 4 : 3;
  const changedSet = new Set(changes);

  const getNewPrice = async () => {
    if (!draft.destination || requote.isPending) return;
    try {
      const q = await requote.mutateAsync({ sourceAccountId: quote.sourceAccountId, sourceKind: quote.sourceKind, destination: draft.destination, amount: quote.amount, currency: quote.currency });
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
        {t('transfer.stepOf', { n: stepTotal, total: stepTotal })}
      </AppText>

      {state.phase === 'checking' ? (
        <Banner tone="checking" title={t('transfer.checkingTitle')} body={state.outcome.error.code === 'OFFLINE' ? `${t('transfer.checkingBody')} ${t('transfer.offlineBody')}` : t('transfer.checkingBody')} />
      ) : null}
      {rejection && !NEEDS_REQUOTE.has(rejection.code) ? <Banner tone="danger" title={t('transfer.rejectedTitle')} body={errorMessage(rejection, t)} /> : null}
      {changes.length > 0 && state.phase !== 'checking' ? <Banner tone="pending" icon="alert-circle" body={t('transfer.changedBanner')} /> : null}

      <Card padded={false}>
        <DetailRow label={t('transfer.from')} value={fromName} sub={fromSub} />
        <Divider inset={space[4]} />
        <DetailRow label={t('transfer.to')} value={toName} sub={toSub} changed={changedSet.has('name')} was={previousQuote?.destination.name} />
        <Divider inset={space[4]} />
        <DetailRow label={t('transfer.route')} value={quote.route.replace(/-/g, '‑')} changed={changedSet.has('route')} was={previousQuote?.route} />
      </Card>

      <Card padded={false}>
        <DetailRow label={t('transfer.youSend')} value={amountText} changed={changedSet.has('amount')} was={previousQuote ? fmt(previousQuote.amount) : null} />
        <Divider inset={space[4]} />
        <DetailRow label={t('transfer.fee')} value={fmt(quote.fee)} changed={changedSet.has('fee')} was={previousQuote ? fmt(previousQuote.fee) : null} />
        {quote.feeLines.length > 1 || (quote.feeLines.length === 1 && quote.feeLines[0]?.amount !== quote.fee)
          ? quote.feeLines.map((f) => (
              <View key={f.code} style={{ paddingLeft: space[4] }}>
                <DetailRow label={t(`fees.${f.code}`)} value={fmt(f.amount)} />
              </View>
            ))
          : quote.feeLines.length === 1 && quote.feeLines[0]
            ? <AppText variant="meta" color="muted" style={{ paddingHorizontal: space[4], paddingBottom: space[2] }}>{t(`fees.${quote.feeLines[0].code}`)}</AppText>
            : null}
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
          <Banner tone="pending" icon="alert-circle" body={t('transfer.nameUnconfirmed', { provider: providerName(destProvider, dest.providerId) })} />
          <Checkbox label={t('transfer.nameUnconfirmedCheck')} checked={nameChecked} onChange={setNameChecked} />
        </View>
      ) : null}

      {canSaveRecipient ? <Checkbox label={t('transfer.saveRecipient')} checked={saveRecipient} onChange={setSaveRecipient} /> : null}

      <Banner
        tone="neutral"
        icon="lock-closed-outline"
        body={
          quote.sourceKind === 'WALLET'
            ? t('transfer.approveWallet')
            : quote.sourceKind === 'CARD'
              ? t('transfer.approveCard', { issuer: card?.issuerName ?? t('transfer.yourBank') })
              : t('transfer.noPin', { provider: providerName(sourceProvider) })
        }
      />
    </Screen>
  );
}
