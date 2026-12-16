import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, ChoiceList, EmptyState, ErrorState, LoadingRows, Monogram, Screen, TextField } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { displayDecimals, parseAmountInput, toAmountString } from '@/lib/money';
import { useTheme } from '@/theme';

import { useAccounts, useProviders } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { useCards } from '../../cards/hooks';
import { cardName, parseSourceKey, sourceKey } from '../../payments/sources';
import { useTransferDraft } from '../../transfers/draft';
import { useCreateQuote } from '../../transfers/hooks';
import { useWallet, useWalletFundingOptions } from '../hooks';

/** Top up the Welipa Wallet from an eligible account or card. Goes through the same Review as Send. */
export function AddMoneyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const params = useLocalSearchParams<{ currency?: string }>();
  const wallet = useWallet();
  const currency = params.currency ?? wallet.data?.balances[0]?.currency;
  const options = useWalletFundingOptions(currency);
  const accounts = useAccounts();
  const cards = useCards();
  const providers = useProviders();
  const quote = useCreateQuote();
  const [source, setSource] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [touched, setTouched] = useState(false);

  const choices = (options.data?.options ?? []).flatMap((o) => {
    if (o.sourceKind === 'ACCOUNT') {
      const a = accounts.data?.find((x) => x.id === o.sourceId);
      if (!a) return [];
      const p = providers.byId.get(a.providerId);
      return [{ value: sourceKey('ACCOUNT', a.id), label: accountName(a, p), description: `${providerName(p, a.providerId)} ${a.maskedIdentifier}`, leading: <Monogram provider={p} size={36} /> }];
    }
    if (o.sourceKind === 'CARD') {
      const c = cards.data?.find((x) => x.id === o.sourceId);
      return c ? [{ value: sourceKey('CARD', c.id), label: cardName(c), description: t(`cards.funding.${c.funding}`) }] : [];
    }
    return [];
  });

  const parsed = currency ? parseAmountInput(amount, currency) : null;
  const decimals = currency ? displayDecimals(currency) : 0;
  const amountError = amount.trim() !== '' && (!parsed || parsed.isZero()) ? (decimals === 0 ? t('transfer.amountInvalid') : t('transfer.amountInvalidDecimals', { decimals })) : null;

  const onContinue = async () => {
    setTouched(true);
    const s = source ? parseSourceKey(source) : null;
    if (!s || !parsed || amountError || !currency || quote.isPending) return;
    const value = toAmountString(parsed, currency);
    const destination = { type: 'WALLET' as const, currency };
    try {
      const q = await quote.mutateAsync({ sourceAccountId: s.id, sourceKind: s.kind, destination, amount: value, currency });
      const d = useTransferDraft.getState();
      d.prepare({ flow: 'topUp', sourceId: s.id, sourceKind: s.kind, destination, amount: value });
      d.setQuote(q);
      router.push('/transfer/review');
    } catch {
      // shown below
    }
  };

  const loading = wallet.isPending || options.isPending || accounts.isPending;
  return (
    <Screen
      title={t('wallet.addTitle')}
      back
      footer={choices.length > 0 ? <Button label={t('transfer.getPrice')} loading={quote.isPending} disabled={!source || !parsed || !!amountError} onPress={() => void onContinue()} /> : undefined}>
      <AppText color="muted">{t('wallet.addIntro')}</AppText>
      {loading ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : wallet.isError || options.isError ? (
        <ErrorState onRetry={() => void Promise.allSettled([wallet.refetch(), options.refetch()])} />
      ) : !currency ? (
        <Card padded={false}>
          <EmptyState icon="wallet-outline" title={t('wallet.unavailableTitle')} body={t('wallet.unavailableBody')} />
        </Card>
      ) : choices.length === 0 ? (
        <Card padded={false}>
          <EmptyState
            icon="link-outline"
            title={t('wallet.addFrom')}
            body={t('wallet.noFundingSources', { currency })}
            action={{ label: t('home.connectAccount'), onPress: () => router.push('/accounts/connect') }}
          />
        </Card>
      ) : (
        <>
          <View style={{ gap: space[2] }}>
            <AppText variant="subheading" accessibilityRole="header">
              {t('wallet.addFrom')}
            </AppText>
            <ChoiceList label={t('wallet.addFrom')} value={source} onChange={setSource} choices={choices} />
          </View>
          <TextField
            label={t('transfer.amountLabel', { currency })}
            value={amount}
            onChangeText={(v) => {
              setAmount(v);
              if (quote.isError) quote.reset();
            }}
            onBlur={() => setTouched(true)}
            keyboardType={decimals === 0 ? 'number-pad' : 'decimal-pad'}
            inputMode={decimals === 0 ? 'numeric' : 'decimal'}
            error={touched ? amountError : null}
            maxLength={16}
          />
        </>
      )}
      {quote.isError ? <Banner tone="danger" body={errorMessage(quote.error, t, 'money')} /> : null}
    </Screen>
  );
}
