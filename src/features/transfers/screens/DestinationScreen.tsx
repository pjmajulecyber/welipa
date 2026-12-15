import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, ChoiceList, ErrorState, Screen, TextField } from '@/components';
import { normalizePhone, COUNTRIES } from '@/lib/phone';
import { noBreak } from '@/lib/text';
import { useTheme } from '@/theme';

import { corridorOpen } from '../../accounts/capabilities';
import { useAccounts, useProviderCapabilities, useProviders } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { useTransferDraft } from '../draft';

const RECIPIENT = '__recipient__';

export function DestinationScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const draft = useTransferDraft();
  const accountsQ = useAccounts();
  const providers = useProviders();
  const source = accountsQ.data?.find((a) => a.id === draft.sourceAccountId);
  const sourceProvider = source ? providers.byId.get(source.providerId) : undefined;
  const caps = useProviderCapabilities(source ? [source.providerId] : []);
  const sourceCaps = source ? caps.get(source.providerId) : undefined;

  const initial = draft.destination?.type === 'OWN_ACCOUNT' ? draft.destination.accountId : draft.destination ? RECIPIENT : null;
  const [choice, setChoice] = useState<string | null>(initial);
  const [recipientProvider, setRecipientProvider] = useState<string | null>(draft.destination?.type === 'RECIPIENT' ? draft.destination.providerId : null);
  const [identifier, setIdentifier] = useState(draft.destination?.type === 'RECIPIENT' ? draft.destination.identifier : '');
  const [touched, setTouched] = useState(false);

  if (!source) {
    return (
      <Screen title={t('transfer.toTitle')} back>
        <ErrorState onRetry={() => router.replace('/transfer')} />
      </Screen>
    );
  }

  const fromName = providerName(sourceProvider, source.providerId);
  const own = (accountsQ.data ?? [])
    .filter((a) => a.id !== source.id)
    .map((a) => {
      const p = providers.byId.get(a.providerId);
      const reason =
        a.currency !== source.currency
          ? t('transfer.otherCurrency', { currency: a.currency })
          : !corridorOpen(sourceCaps, a.providerId)
            ? t('transfer.corridorClosed', { from: fromName, to: providerName(p, a.providerId) })
            : undefined;
      return { value: a.id, label: accountName(a, p), description: `${providerName(p, a.providerId)} ${a.maskedIdentifier}`, disabled: !!reason, disabledReason: reason };
    });
  const recipientChoices = (providers.data ?? [])
    .filter((p) => p.country === 'TZ')
    .map((p) => {
      const open = corridorOpen(sourceCaps, p.id);
      const reason = !open ? t('transfer.corridorClosed', { from: fromName, to: noBreak(p.name) }) : !p.available ? t('connect.providerDown') : undefined;
      return { value: p.id, label: noBreak(p.name), disabled: !!reason, disabledReason: reason };
    });
  const rp = recipientProvider ? providers.byId.get(recipientProvider) : undefined;
  const isBank = rp?.kind === 'BANK';
  const cleaned = identifier.replace(/\s/g, '');
  const idError = !rp ? null : isBank ? (/^\d{8,16}$/.test(cleaned) ? null : t('connect.accountNumberInvalid', { min: 8, max: 16 })) : normalizePhone(cleaned, 'TZ') ? null : t('connect.phoneInvalid', { provider: providerName(rp) });

  const canContinue = choice === RECIPIENT ? !!rp && !idError : !!choice && own.some((o) => o.value === choice && !o.disabled);

  const onContinue = () => {
    setTouched(true);
    if (!canContinue || !choice) return;
    if (choice === RECIPIENT && rp) {
      const id = isBank ? cleaned : (normalizePhone(cleaned, 'TZ') ?? cleaned);
      const prev = draft.destination;
      if (!(prev?.type === 'RECIPIENT' && prev.providerId === rp.id && prev.identifier === id)) draft.setDestination({ type: 'RECIPIENT', providerId: rp.id, identifier: id });
    } else {
      const prev = draft.destination;
      if (!(prev?.type === 'OWN_ACCOUNT' && prev.accountId === choice)) draft.setDestination({ type: 'OWN_ACCOUNT', accountId: choice });
    }
    router.push('/transfer/amount');
  };

  return (
    <Screen title={t('transfer.toTitle')} back footer={<Button label={t('common.continue')} disabled={!choice} onPress={onContinue} />}>
      <AppText variant="meta" color="muted">
        {t('transfer.step', { n: 2 })}
      </AppText>
      <AppText color="muted">
        {t('transfer.from')}: {accountName(source, sourceProvider)} · {source.maskedIdentifier}
      </AppText>
      <View style={{ gap: space[2] }}>
        <AppText variant="subheading" accessibilityRole="header">
          {t('transfer.ownAccounts')}
        </AppText>
        <ChoiceList label={t('transfer.toTitle')} value={choice} onChange={setChoice} choices={[...own, { value: RECIPIENT, label: t('transfer.newRecipient'), description: t('transfer.newRecipientBody') }]} />
      </View>
      {choice === RECIPIENT ? (
        <View style={{ gap: space[3] }}>
          <AppText weight="semibold">{t('transfer.recipientProvider')}</AppText>
          <ChoiceList label={t('transfer.recipientProvider')} value={recipientProvider} onChange={setRecipientProvider} choices={recipientChoices} />
          {rp ? (
            <TextField
              label={isBank ? t('transfer.recipientAccount') : t('transfer.recipientNumber')}
              value={identifier}
              onChangeText={setIdentifier}
              onBlur={() => setTouched(true)}
              keyboardType={isBank ? 'number-pad' : 'phone-pad'}
              placeholder={isBank ? undefined : COUNTRIES.TZ.example}
              helper={t('transfer.recipientHint', { provider: providerName(rp) })}
              error={touched ? idError : null}
              maxLength={20}
            />
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
