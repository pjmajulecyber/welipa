import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, ChoiceList, EmptyState, ErrorState, LoadingRows, Monogram, Screen, TextField } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { compare, displayDecimals, formatMoney, parseAmountInput, toAmountString } from '@/lib/money';
import { useTheme } from '@/theme';

import { useAccounts, useProviders } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { useTransferDraft } from '../../transfers/draft';
import { useCreateQuote } from '../../transfers/hooks';
import { WalletBalancePanel } from '../components/WalletBalancePanel';
import { useWallet, useWalletPayoutAccounts } from '../hooks';

/** Move available wallet money to one of the customer's own accounts. Pending money can't be withdrawn. */
export function WithdrawScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const params = useLocalSearchParams<{ currency?: string }>();
  const wallet = useWallet();
  const balance = wallet.data?.balances.find((b) => b.currency === params.currency) ?? wallet.data?.balances[0];
  const currency = balance?.currency;
  const payout = useWalletPayoutAccounts(currency);
  const accounts = useAccounts();
  const providers = useProviders();
  const quote = useCreateQuote();
  const [target, setTarget] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [touched, setTouched] = useState(false);

  const choices = (payout.data?.accountIds ?? []).flatMap((id) => {
    const a = accounts.data?.find((x) => x.id === id);
    if (!a) return [];
    const p = providers.byId.get(a.providerId);
    return [{ value: a.id, label: accountName(a, p), description: `${providerName(p, a.providerId)} ${a.maskedIdentifier}`, leading: <Monogram provider={p} size={36} /> }];
  });

  const parsed = currency ? parseAmountInput(amount, currency) : null;
  const decimals = currency ? displayDecimals(currency) : 0;
  let amountError: string | null = null;
  if (amount.trim() !== '' && (!parsed || parsed.isZero())) amountError = decimals === 0 ? t('transfer.amountInvalid') : t('transfer.amountInvalidDecimals', { decimals });
  else if (parsed && balance && compare(parsed, balance.available) > 0) amountError = t('wallet.overAvailable', { amount: formatMoney(balance.available, balance.currency) });

  const onContinue = async () => {
    setTouched(true);
    if (!target || !parsed || amountError || !balance || quote.isPending) return;
    const value = toAmountString(parsed, balance.currency);
    const destination = { type: 'OWN_ACCOUNT' as const, accountId: target };
    try {
      const q = await quote.mutateAsync({ sourceAccountId: balance.walletId, sourceKind: 'WALLET', destination, amount: value, currency: balance.currency });
      const d = useTransferDraft.getState();
      d.prepare({ flow: 'withdraw', sourceId: balance.walletId, sourceKind: 'WALLET', destination, amount: value });
      d.setQuote(q);
      router.push('/transfer/review');
    } catch {
      // shown below
    }
  };

  return (
    <Screen
      title={t('wallet.withdrawTitle')}
      back
      footer={choices.length > 0 ? <Button label={t('transfer.getPrice')} loading={quote.isPending} disabled={!target || !parsed || !!amountError} onPress={() => void onContinue()} /> : undefined}>
      <AppText color="muted">{t('wallet.withdrawIntro')}</AppText>
      {wallet.isPending || payout.isPending || accounts.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : wallet.isError || payout.isError ? (
        <ErrorState onRetry={() => void Promise.allSettled([wallet.refetch(), payout.refetch()])} />
      ) : !balance ? (
        <Card padded={false}>
          <EmptyState icon="wallet-outline" title={t('wallet.unavailableTitle')} body={t('wallet.unavailableBody')} />
        </Card>
      ) : (
        <>
          <WalletBalancePanel balance={balance} />
          {choices.length === 0 ? (
            <Card padded={false}>
              <EmptyState icon="link-outline" title={t('wallet.withdrawTo')} body={t('wallet.noPayoutAccounts', { currency: balance.currency })} action={{ label: t('home.connectAccount'), onPress: () => router.push('/accounts/connect') }} />
            </Card>
          ) : (
            <>
              <View style={{ gap: space[2] }}>
                <AppText variant="subheading" accessibilityRole="header">
                  {t('wallet.withdrawTo')}
                </AppText>
                <ChoiceList label={t('wallet.withdrawTo')} value={target} onChange={setTarget} choices={choices} />
              </View>
              <TextField
                label={t('transfer.amountLabel', { currency: balance.currency })}
                value={amount}
                onChangeText={(v) => {
                  setAmount(v);
                  setTouched(true);
                  if (quote.isError) quote.reset();
                }}
                keyboardType={decimals === 0 ? 'number-pad' : 'decimal-pad'}
                inputMode={decimals === 0 ? 'numeric' : 'decimal'}
                helper={t('wallet.availableToWithdraw', { amount: formatMoney(balance.available, balance.currency) })}
                error={touched ? amountError : null}
                maxLength={16}
              />
            </>
          )}
        </>
      )}
      {quote.isError ? <Banner tone="danger" body={errorMessage(quote.error, t, 'money')} /> : null}
    </Screen>
  );
}
