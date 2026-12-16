import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import type { PaymentRequest } from '@/api/schemas';
import { AppText, Banner, Button, Card, ErrorState, QrCode, Screen, TextField } from '@/components';
import { formatRelative } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { logger } from '@/lib/logger';
import { displayDecimals, formatMoney, parseAmountInput, toAmountString } from '@/lib/money';
import { useTheme } from '@/theme';

import { useCreatePaymentRequest, useReceiveDetails } from '../hooks';

/** Ask for a specific amount: a dynamic personal QR, and a link when the backend offers one. */
export function RequestMoneyScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const details = useReceiveDetails();
  const create = useCreatePaymentRequest();
  const currency = details.data?.currency;
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const [request, setRequest] = useState<PaymentRequest | null>(null);

  if (details.isError) {
    return (
      <Screen title={t('receive.requestTitle')} back>
        <ErrorState body={t('receive.loadError')} onRetry={() => void details.refetch()} />
      </Screen>
    );
  }

  const parsed = currency ? parseAmountInput(amount, currency) : null;
  const decimals = currency ? displayDecimals(currency) : 0;
  const error = amount.trim() !== '' && (!parsed || parsed.isZero()) ? (decimals === 0 ? t('transfer.amountInvalid') : t('transfer.amountInvalidDecimals', { decimals })) : null;

  const onCreate = async () => {
    setTouched(true);
    if (!parsed || error || !currency) return;
    try {
      setRequest(await create.mutateAsync({ amount: toAmountString(parsed, currency), currency, note: note.trim() || null }));
    } catch {
      // shown below
    }
  };

  const share = async () => {
    if (!request) return;
    const amountText = formatMoney(request.amount, request.currency);
    try {
      await Share.share({
        message: request.shareUrl
          ? t('receive.requestShareLink', { amount: amountText, id: request.welipaId, url: request.shareUrl })
          : t('receive.requestShare', { amount: amountText, id: request.welipaId }),
      });
    } catch (e) {
      logger.warn('share failed', { reason: e instanceof Error ? e.message : 'unknown' });
    }
  };

  if (request) {
    const amountText = formatMoney(request.amount, request.currency);
    return (
      <Screen
        title={t('receive.requestTitle')}
        back
        footer={<Button label={t('receive.requestNew')} variant="secondary" onPress={() => setRequest(null)} />}>
        <Card style={{ alignItems: 'center', gap: space[3] }}>
          <AppText variant="meta" color="muted">
            {t('receive.requesting')}
          </AppText>
          <AppText variant="amountLarge">{amountText}</AppText>
          {request.note ? <AppText color="muted">{request.note}</AppText> : null}
          <QrCode payload={request.qrPayload} accessibilityLabel={t('receive.requestQrA11y', { amount: amountText })} />
          <AppText variant="meta" color="muted">
            {t('receive.expires', { when: formatRelative(request.expiresAt, t) })}
          </AppText>
        </Card>
        <Button label={request.shareUrl ? t('receive.shareLink') : t('receive.share')} icon="share-outline" onPress={() => void share()} />
        <Banner tone="neutral" body={t('receive.requestNote')} />
      </Screen>
    );
  }

  return (
    <Screen
      title={t('receive.requestTitle')}
      back
      footer={<Button label={t('receive.requestCreate')} loading={create.isPending} disabled={!parsed || !!error || !currency} onPress={() => void onCreate()} />}>
      <AppText color="muted">{t('receive.requestIntro')}</AppText>
      <TextField
        label={t('transfer.amountLabel', { currency: currency ?? '' })}
        value={amount}
        onChangeText={(v) => {
          setAmount(v);
          setTouched(true);
        }}
        keyboardType={decimals === 0 ? 'number-pad' : 'decimal-pad'}
        inputMode={decimals === 0 ? 'numeric' : 'decimal'}
        error={touched ? error : null}
        maxLength={16}
        autoFocus
      />
      <TextField label={t('receive.requestNoteLabel')} value={note} onChangeText={setNote} maxLength={80} />
      {create.isError ? <Banner tone="danger" body={errorMessage(create.error, t)} /> : null}
    </Screen>
  );
}
