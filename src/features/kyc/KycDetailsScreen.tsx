import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';

import type { IdDocumentType } from '@/api/schemas';
import { AppText, Banner, Button, ChoiceList, Screen, TextField } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useMe } from '../profile/hooks';
import { parseDob, useKycDraft, useStartKyc } from './hooks';

const DOC_TYPES: IdDocumentType[] = ['NIDA', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID'];

export function KycDetailsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const me = useMe();
  const start = useStartKyc();
  const setDocType = useKycDraft((s) => s.setDocType);

  const schema = z.object({
    firstName: z.string().trim().min(1, t('kyc.required')),
    lastName: z.string().trim().min(1, t('kyc.required')),
    dob: z.string().refine((v) => parseDob(v) !== null, t('kyc.dobInvalid')),
    documentType: z.enum(['NIDA', 'PASSPORT', 'DRIVING_LICENCE', 'VOTER_ID'], { message: t('kyc.required') }),
    documentNumber: z.string().trim().min(4, t('kyc.docNumberInvalid')),
  });
  type Form = z.infer<typeof schema>;
  const { control, handleSubmit, formState } = useForm<Form>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { firstName: me.data?.firstName ?? '', lastName: me.data?.lastName ?? '', dob: '', documentNumber: '' },
  });

  const onSubmit = handleSubmit(async (v) => {
    const dateOfBirth = parseDob(v.dob);
    if (!dateOfBirth) return;
    await start.mutateAsync({ firstName: v.firstName.trim(), lastName: v.lastName.trim(), dateOfBirth, documentType: v.documentType, documentNumber: v.documentNumber.trim() });
    setDocType(v.documentType);
    router.push('/kyc/documents');
  });

  const field = (name: 'firstName' | 'lastName' | 'documentNumber', label: string, extra: object = {}) => (
    <Controller
      control={control}
      name={name}
      render={({ field: f }) => <TextField label={label} value={f.value} onChangeText={f.onChange} onBlur={f.onBlur} error={formState.errors[name]?.message} {...extra} />}
    />
  );

  return (
    <Screen title={t('kyc.detailsTitle')} back footer={<Button label={t('common.continue')} loading={start.isPending} onPress={() => void onSubmit()} />}>
      <AppText color="muted">{t('kyc.detailsBody')}</AppText>
      {field('firstName', t('kyc.firstName'), { autoComplete: 'given-name', textContentType: 'givenName' })}
      {field('lastName', t('kyc.lastName'), { autoComplete: 'family-name', textContentType: 'familyName' })}
      <Controller
        control={control}
        name="dob"
        render={({ field: f }) => (
          <TextField
            label={t('kyc.dob')}
            value={f.value}
            onChangeText={(v) => {
              const digits = v.replace(/\D/g, '').slice(0, 8);
              f.onChange([digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/'));
            }}
            onBlur={f.onBlur}
            keyboardType="number-pad"
            placeholder="DD/MM/YYYY"
            helper={t('kyc.dobHelper')}
            error={formState.errors.dob?.message}
          />
        )}
      />
      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('kyc.docType')}</AppText>
        <Controller
          control={control}
          name="documentType"
          render={({ field: f }) => (
            <ChoiceList<IdDocumentType> label={t('kyc.docType')} value={f.value ?? null} onChange={f.onChange} choices={DOC_TYPES.map((d) => ({ value: d, label: t(`kyc.docTypes.${d}`) }))} />
          )}
        />
        {formState.errors.documentType ? (
          <AppText variant="meta" color="danger">
            {formState.errors.documentType.message}
          </AppText>
        ) : null}
      </View>
      {field('documentNumber', t('kyc.docNumber'), { autoCapitalize: 'characters' })}
      {start.isError ? <Banner tone="danger" body={errorMessage(start.error, t)} /> : null}
    </Screen>
  );
}
