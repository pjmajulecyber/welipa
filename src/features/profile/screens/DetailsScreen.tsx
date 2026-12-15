import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Banner, Button, ErrorState, LoadingRows, Screen, TextField } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { maskPhone } from '@/lib/mask';

import { useMe, useUpdateMe } from '../hooks';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function DetailsScreen() {
  const { t } = useTranslation();
  const me = useMe();
  if (!me.data) {
    return (
      <Screen title={t('profile.edit')} back>
        {me.isError ? <ErrorState onRetry={() => void me.refetch()} /> : <LoadingRows rows={3} />}
      </Screen>
    );
  }
  return <DetailsForm firstName={me.data.firstName ?? ''} lastName={me.data.lastName ?? ''} email={me.data.email ?? ''} phone={me.data.phone} locked={me.data.kycStatus === 'APPROVED'} />;
}

function DetailsForm(props: { firstName: string; lastName: string; email: string; phone: string; locked: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const update = useUpdateMe();
  const [firstName, setFirstName] = useState(props.firstName);
  const [lastName, setLastName] = useState(props.lastName);
  const [email, setEmail] = useState(props.email);
  const emailError = email.trim() && !EMAIL.test(email.trim()) ? t('profile.emailInvalid') : null;

  const save = () => {
    if (emailError) return;
    update.mutate(
      { ...(props.locked ? {} : { firstName: firstName.trim(), lastName: lastName.trim() }), email: email.trim() || null },
      { onSuccess: () => router.back() },
    );
  };

  return (
    <Screen title={t('profile.edit')} back footer={<Button label={t('common.save')} loading={update.isPending} disabled={!!emailError} onPress={save} />}>
      <TextField label={t('profile.firstName')} value={firstName} onChangeText={setFirstName} editable={!props.locked} autoComplete="given-name" />
      <TextField label={t('profile.lastName')} value={lastName} onChangeText={setLastName} editable={!props.locked} autoComplete="family-name" />
      {props.locked ? (
        <AppText variant="meta" color="muted">
          {t('profile.nameLocked')}
        </AppText>
      ) : null}
      <TextField label={t('profile.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" error={emailError} />
      <TextField label={t('profile.phone')} value={maskPhone(props.phone)} editable={false} />
      {update.isError ? <Banner tone="danger" body={errorMessage(update.error, t)} /> : null}
    </Screen>
  );
}
