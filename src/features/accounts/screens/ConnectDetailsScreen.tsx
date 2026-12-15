import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ConnectionField } from '@/api/schemas';
import { AppText, Banner, Button, ErrorState, LoadingRows, Screen, TextField } from '@/components';
import { COUNTRIES, normalizePhone } from '@/lib/phone';

import { useConnectDraft } from '../connectDraft';
import { useConnectionMethods, useProviders } from '../hooks';
import { providerName } from '../names';

function validate(field: ConnectionField, value: string): string | null {
  const v = value.replace(/\s/g, '');
  if (field.kind === 'PHONE') return normalizePhone(v, 'TZ') ? null : 'phone';
  if (field.kind === 'ACCOUNT_NUMBER') {
    const min = field.minLength ?? 6;
    const max = field.maxLength ?? 20;
    return /^\d+$/.test(v) && v.length >= min && v.length <= max ? null : 'account';
  }
  return v.length > 0 ? null : 'text';
}

export function ConnectDetailsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const providerId = useConnectDraft((s) => s.providerId);
  const setDetails = useConnectDraft((s) => s.setDetails);
  const providers = useProviders();
  const methods = useConnectionMethods(providerId);
  const provider = providerId ? providers.byId.get(providerId) : undefined;
  const name = providerName(provider, providerId ?? '');
  const method = methods.data?.[0];
  const [values, setValues] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);

  if (!providerId) {
    return (
      <Screen title={t('connect.title')} back>
        <ErrorState onRetry={() => router.replace('/accounts/connect')} />
      </Screen>
    );
  }

  const errors = method ? method.fields.map((f) => ({ f, e: validate(f, values[f.key] ?? '') })) : [];
  const valid = !!method && errors.every((x) => !x.e);

  const errorText = (f: ConnectionField, e: string | null) => {
    if (!touched || !e) return null;
    if (e === 'phone') return t('connect.phoneInvalid', { provider: name });
    if (e === 'account') return t('connect.accountNumberInvalid', { min: f.minLength ?? 6, max: f.maxLength ?? 20 });
    return t('kyc.required');
  };

  const onContinue = () => {
    setTouched(true);
    if (!method || !valid) return;
    const fields: Record<string, string> = {};
    for (const f of method.fields) {
      const raw = (values[f.key] ?? '').replace(/\s/g, '');
      fields[f.key] = f.kind === 'PHONE' ? (normalizePhone(raw, 'TZ') ?? raw) : raw;
    }
    setDetails(method.id, fields, method.permissions);
    router.push('/accounts/connect/consent');
  };

  return (
    <Screen title={t('connect.detailsTitle', { provider: name })} back footer={<Button label={t('common.continue')} disabled={!method} onPress={onContinue} />}>
      <AppText variant="meta" color="muted">
        {t('connect.step', { n: 2 })}
      </AppText>
      <AppText color="muted">{t('connect.detailsBody')}</AppText>
      {methods.isPending ? (
        <LoadingRows rows={1} />
      ) : methods.isError || !method ? (
        <ErrorState onRetry={() => void methods.refetch()} />
      ) : (
        method.fields.map((f) => {
          const e = errors.find((x) => x.f.key === f.key)?.e ?? null;
          const isPhone = f.kind === 'PHONE';
          return (
            <TextField
              key={f.key}
              label={t(f.labelKey as 'connect.field.phone')}
              value={values[f.key] ?? ''}
              onChangeText={(v) => setValues((s) => ({ ...s, [f.key]: v }))}
              onBlur={() => setTouched(true)}
              keyboardType={isPhone ? 'phone-pad' : 'number-pad'}
              autoComplete={isPhone ? 'tel' : 'off'}
              placeholder={isPhone ? COUNTRIES.TZ.example : undefined}
              helper={isPhone ? t('phone.example', { example: COUNTRIES.TZ.example }) : undefined}
              error={errorText(f, e)}
              maxLength={isPhone ? 16 : (f.maxLength ?? 20) + 4}
            />
          );
        })
      )}
      <Banner tone="neutral" icon="lock-closed-outline" body={t('connect.notYourPin')} />
    </Screen>
  );
}
