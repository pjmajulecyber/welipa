import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { PaymentOption } from '@/api/schemas';
import { AppText, Banner, Button, Card, ChoiceList, Divider, EmptyState, ErrorState, LoadingRows, Monogram, Screen, TextField, type Choice } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { displayDecimals, formatMoney, parseAmountInput, toAmountString } from '@/lib/money';
import { useTheme } from '@/theme';

import { accountName, providerName } from '../../accounts/names';
import { useCardPreferences } from '../../cards/hooks';
import { DetailRow } from '../../transfers/components/DetailRow';
import { useTransferDraft } from '../../transfers/draft';
import { useCreateQuote } from '../../transfers/hooks';
import { usePaymentOptions } from '../hooks';
import { usePayDraft } from '../payDraft';
import { cardName, parseSourceKey, sourceKey, useSourceLookup, WALLET_NAME } from '../sources';

/**
 * Pay a verified merchant. The backend returns only the ways this customer can pay this merchant for
 * this amount; nothing else is offered. Fees are shown before the customer goes on to Review.
 */
export function PayMerchantScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const { merchantId } = useLocalSearchParams<{ merchantId: string }>();
  const { merchant, qr } = usePayDraft();
  const lookup = useSourceLookup();
  const prefs = useCardPreferences();
  const quote = useCreateQuote();
  const fixed = qr?.dynamic ? qr.amount : null;
  const [amount, setAmount] = useState(fixed ?? '');
  const [committed, setCommitted] = useState<string | null>(fixed);
  const [picked, setPicked] = useState<string | null>(null);
  const currency = merchant?.currency ?? null;
  const options = usePaymentOptions(merchant?.id ?? null, committed, currency);

  if (!merchant || merchant.id !== merchantId) {
    return (
      <Screen title={t('pay.title')} back>
        <ErrorState body={t('pay.lost')} onRetry={() => router.replace('/pay')} />
      </Screen>
    );
  }
  const cur = merchant.currency;
  const parsed = parseAmountInput(amount, cur);
  const decimals = displayDecimals(cur);
  const amountError = amount.trim() !== '' && (!parsed || parsed.isZero()) ? (decimals === 0 ? t('transfer.amountInvalid') : t('transfer.amountInvalidDecimals', { decimals })) : null;

  const label = (o: PaymentOption): { label: string; description?: string; leading?: ReactNode } | null => {
    if (o.sourceKind === 'WALLET') {
      const b = lookup.wallet?.balances.find((x) => x.walletId === o.sourceId);
      return { label: WALLET_NAME, description: b ? t('pay.walletAvailable', { amount: formatMoney(b.available, b.currency) }) : undefined };
    }
    if (o.sourceKind === 'CARD') {
      const c = lookup.cards.get(o.sourceId);
      return c ? { label: cardName(c), description: t(`cards.funding.${c.funding}`) } : null;
    }
    const a = lookup.accounts.get(o.sourceId);
    if (!a) return null;
    const p = lookup.providers.get(a.providerId);
    return { label: accountName(a, p), description: `${providerName(p, a.providerId)} ${a.maskedIdentifier}`, leading: <Monogram provider={p} size={36} /> };
  };
  const opts = options.data?.options ?? [];
  const choices: Choice<string>[] = opts.flatMap((o) => {
    const l = label(o);
    if (!l) return [];
    const fee = o.feeHint === null ? t('pay.feeAtReview') : /^0(\.0+)?$/.test(o.feeHint) ? t('pay.noFee') : t('pay.fee', { fee: formatMoney(o.feeHint, cur) });
    return [{ value: sourceKey(o.sourceKind, o.sourceId), label: l.label, description: [l.description, fee].filter(Boolean).join(' · '), leading: l.leading }];
  });
  // Suggest the customer's preferred kind of source when it's eligible; they can always pick another.
  const preferred = prefs.data ? opts.find((o) => o.sourceKind === prefs.data.preferredMerchantSource && (o.sourceKind !== 'CARD' || lookup.cards.get(o.sourceId)?.isDefault)) : undefined;
  const selected = picked ?? (preferred ? sourceKey(preferred.sourceKind, preferred.sourceId) : null);
  const selectedValid = !!selected && choices.some((c) => c.value === selected);

  const showOptions = () => {
    if (!parsed || amountError) return;
    setPicked(null);
    setCommitted(toAmountString(parsed, cur));
  };

  const onContinue = async () => {
    const s = selected ? parseSourceKey(selected) : null;
    if (!s || !committed || quote.isPending) return;
    const destination = { type: 'MERCHANT' as const, merchantId: merchant.id, qrId: qr?.qrId ?? null };
    try {
      const q = await quote.mutateAsync({ sourceAccountId: s.id, sourceKind: s.kind, destination, amount: committed, currency: cur });
      const d = useTransferDraft.getState();
      d.prepare({ flow: 'merchant', sourceId: s.id, sourceKind: s.kind, destination, amount: committed });
      d.setQuote(q);
      router.push('/transfer/review');
    } catch {
      // shown below
    }
  };

  const amountChanged = !!committed && !fixed && parsed && toAmountString(parsed, cur) !== committed;
  const footer =
    committed && !amountChanged ? (
      <Button label={t('transfer.getPrice')} loading={quote.isPending} disabled={!selectedValid} onPress={() => void onContinue()} />
    ) : (
      <Button label={t('pay.showOptions')} disabled={!parsed || !!amountError} onPress={showOptions} />
    );

  return (
    <Screen title={t('pay.title')} back footer={footer}>
      <Card padded={false}>
        <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', padding: space[4] }}>
          <Monogram name={merchant.name} size={44} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="subheading">{merchant.name}</AppText>
            <AppText variant="meta" color={merchant.verified ? 'success' : 'pending'}>
              {merchant.verified ? t('scan.verified') : t('scan.unverified')}
            </AppText>
          </View>
        </View>
        <Divider inset={space[4]} />
        {merchant.tillNumber ? <DetailRow label={t('pay.till')} value={merchant.tillNumber} /> : null}
        {merchant.city ? <DetailRow label={t('pay.location')} value={merchant.city} /> : null}
        {qr?.reference ? <DetailRow label={t('scan.reference')} value={qr.reference} /> : null}
      </Card>

      {fixed ? (
        <Card>
          <AppText variant="meta" color="muted">
            {t('pay.fixedAmount')}
          </AppText>
          <AppText variant="amountLarge">{formatMoney(fixed, cur)}</AppText>
        </Card>
      ) : (
        <TextField
          label={t('transfer.amountLabel', { currency: cur })}
          value={amount}
          onChangeText={(v) => {
            setAmount(v);
            if (quote.isError) quote.reset();
          }}
          keyboardType={decimals === 0 ? 'number-pad' : 'decimal-pad'}
          inputMode={decimals === 0 ? 'numeric' : 'decimal'}
          error={amountError}
          maxLength={16}
          autoFocus
        />
      )}

      {committed && !amountChanged ? (
        <View style={{ gap: space[2] }}>
          <AppText variant="subheading" accessibilityRole="header">
            {t('pay.howToPay')}
          </AppText>
          {options.isPending ? (
            <Card padded={false}>
              <LoadingRows rows={3} />
            </Card>
          ) : options.isError ? (
            <ErrorState body={errorMessage(options.error, t)} onRetry={() => void options.refetch()} />
          ) : choices.length === 0 ? (
            <Card padded={false}>
              <EmptyState icon="card-outline" title={t('pay.noOptionsTitle')} body={t('pay.noOptionsBody', { merchant: merchant.name })} />
            </Card>
          ) : (
            <>
              <ChoiceList label={t('pay.howToPay')} value={selected} onChange={setPicked} choices={choices} />
              <AppText variant="meta" color="muted">
                {t('pay.onlyEligible')}
              </AppText>
            </>
          )}
        </View>
      ) : null}
      {quote.isError ? <Banner tone="danger" body={errorMessage(quote.error, t, 'money')} /> : null}
    </Screen>
  );
}
