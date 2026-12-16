import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Banner, Button, Screen, TextField } from '@/components';
import { errorMessage } from '@/lib/errorMessage';

import { useFindMerchant } from '../hooks';
import { usePayDraft } from '../payDraft';

/** Pay Merchant by till / merchant number. Only participating merchants the backend verifies can be paid. */
export function PayLookupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const find = useFindMerchant();
  const [till, setTill] = useState('');
  const cleaned = till.replace(/\s/g, '');
  const valid = /^\d{5,10}$/.test(cleaned);

  const onFind = async () => {
    if (!valid) return;
    try {
      const m = await find.mutateAsync(cleaned);
      usePayDraft.getState().fromLookup(m);
      router.push(`/pay/${m.id}`);
    } catch {
      // shown below
    }
  };

  return (
    <Screen
      title={t('pay.title')}
      back
      footer={<Button label={t('pay.find')} loading={find.isPending} disabled={!valid} onPress={() => void onFind()} />}>
      <AppText color="muted">{t('pay.intro')}</AppText>
      <TextField
        label={t('pay.tillLabel')}
        value={till}
        onChangeText={(v) => {
          setTill(v);
          if (find.isError) find.reset();
        }}
        keyboardType="number-pad"
        inputMode="numeric"
        helper={t('pay.tillHelper')}
        maxLength={12}
        autoFocus
      />
      {find.isError ? <Banner tone="danger" body={errorMessage(find.error, t)} /> : null}
      <Button label={t('pay.scanInstead')} variant="ghost" icon="qr-code-outline" onPress={() => router.push('/scan')} />
    </Screen>
  );
}
