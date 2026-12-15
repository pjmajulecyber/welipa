import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isApiError } from '@/api/errors';
import { AppText, Banner, Button, ErrorState, Screen, TextField } from '@/components';
import { formatRelative } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { compare, displayDecimals, formatMoney, parseAmountInput, toAmountString } from '@/lib/money';

import { useAccounts, useBalance, useProviderCapabilities, useProviders } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { useTransferDraft } from '../draft';
import { useCreateQuote } from '../hooks';

export function AmountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const draft = useTransferDraft();
  const accountsQ = useAccounts();
  const providers = useProviders();
  const source = accountsQ.data?.find((a) => a.id === draft.sourceAccountId);
  const provider = source ? providers.byId.get(source.providerId) : undefined;
  const caps = useProviderCapabilities(source ? [source.providerId] : []);
  const limits = source ? caps.get(source.providerId)?.limits.find((l) => l.currency === source.currency) : undefined;
  const { q: balanceQ } = useBalance(source);
  const quote = useCreateQuote();
  const [amount, setAmount] = useState(draft.amount);
  const [note, setNote] = useState(draft.note);
  const [touched, setTouched] = useState(false);

  if (!source || !draft.destination) {
    return (
      <Screen title={t('transfer.amountTitle')} back>
        <ErrorState onRetry={() => router.replace('/transfer')} />
      </Screen>
    );
  }
  const currency = source.currency;
  const parsed = parseAmountInput(amount, currency);
  const decimals = displayDecimals(currency);

  let error: string | null = null;
  if (amount.trim() !== '' && !parsed) error = decimals === 0 ? t('transfer.amountInvalid') : t('transfer.amountInvalidDecimals', { decimals });
  else if (parsed && limits && compare(parsed, limits.min) < 0) error = t('transfer.amountTooLow', { min: formatMoney(limits.min, currency) });
  else if (parsed && limits && compare(parsed, limits.max) > 0) error = t('transfer.amountTooHigh', { max: formatMoney(limits.max, currency) });
  else if (parsed && parsed.isZero()) error = t('transfer.amountTooLow', { min: formatMoney(limits?.min ?? '1', currency) });

  const balance = balanceQ.data?.status === 'AVAILABLE' ? balanceQ.data : null;
  const overBalance = parsed && !error && balance && compare(parsed, balance.available) > 0;

  const onContinue = async () => {
    setTouched(true);
    if (!parsed || error || quote.isPending || !draft.destination) return;
    const value = toAmountString(parsed, currency);
    if (value !== draft.amount || note.trim() !== draft.note) draft.setAmount(value, note.trim());
    try {
      const q = await quote.mutateAsync({ sourceAccountId: source.id, destination: draft.destination, amount: value, currency });
      useTransferDraft.getState().setQuote(q);
      router.push('/transfer/review');
    } catch {
      // shown below
    }
  };

  const quoteError = quote.error;
  const destinationProblem = isApiError(quoteError) && (quoteError.code === 'INVALID_DESTINATION' || quoteError.code === 'CORRIDOR_UNAVAILABLE');

  return (
    <Screen
      title={t('transfer.amountTitle')}
      back
      footer={<Button label={t('transfer.getPrice')} loading={quote.isPending} disabled={!parsed || !!error || quote.isPending} onPress={() => void onContinue()} />}>
      <AppText variant="meta" color="muted">
        {t('transfer.step', { n: 3 })}
      </AppText>
      <AppText color="muted">
        {t('transfer.from')}: {accountName(source, provider)} · {source.maskedIdentifier}
      </AppText>
      <TextField
        label={t('transfer.amountLabel', { currency })}
        value={amount}
        onChangeText={(v) => {
          setAmount(v);
          setTouched(true);
          if (quote.isError) quote.reset();
        }}
        keyboardType={decimals === 0 ? 'number-pad' : 'decimal-pad'}
        inputMode={decimals === 0 ? 'numeric' : 'decimal'}
        helper={limits ? t('transfer.amountHelper', { min: formatMoney(limits.min, currency), max: formatMoney(limits.max, currency) }) : undefined}
        error={touched ? error : null}
        autoFocus
        maxLength={16}
      />
      {balance ? (
        <AppText variant="meta" color="muted">
          {t('accounts.balance')}: {formatMoney(balance.available, currency)} · {t('balance.checked', { when: formatRelative(balance.asOf, t) })}
        </AppText>
      ) : null}
      {overBalance && balance ? (
        <Banner tone="pending" body={t('transfer.amountOverBalance', { balance: formatMoney(balance.available, currency), when: formatRelative(balance.asOf, t), provider: providerName(provider) })} />
      ) : null}
      <TextField label={t('transfer.noteLabel')} value={note} onChangeText={setNote} maxLength={140} helper={t('transfer.noteHelper')} />
      {quote.isError ? (
        <Banner
          tone="danger"
          body={errorMessage(quoteError, t)}
          action={destinationProblem ? <Button variant="secondary" compact block={false} label={t('common.back')} onPress={() => router.back()} /> : undefined}
        />
      ) : null}
    </Screen>
  );
}
