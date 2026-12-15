import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useApi } from '@/api/ApiProvider';
import type { DisputeRequest } from '@/api/schemas';
import { AppText, Banner, Button, ChoiceList, ErrorState, LoadingRows, Screen, TextField } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useProviders } from '../accounts/hooks';
import { providerName } from '../accounts/names';
import { useTransfer } from '../transfers/hooks';

type Reason = DisputeRequest['reason'];
const REASONS: Reason[] = ['NOT_RECEIVED', 'WRONG_AMOUNT', 'WRONG_RECIPIENT', 'NOT_AUTHORISED', 'OTHER'];

export function ReportProblemScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const api = useApi();
  const { id } = useLocalSearchParams<{ id: string }>();
  const transfer = useTransfer(id);
  const providers = useProviders();
  const provider = transfer.data ? providers.byId.get(transfer.data.sourceProviderId) : undefined;
  const name = providerName(provider, transfer.data?.sourceProviderId ?? '');
  const [reason, setReason] = useState<Reason | null>(null);
  const [description, setDescription] = useState('');
  const [tried, setTried] = useState(false);
  const dispute = useMutation({ mutationFn: (req: DisputeRequest) => api.disputeTransfer(id, req) });

  if (!transfer.data) {
    return (
      <Screen title={t('dispute.title')} back>
        {transfer.isError ? <ErrorState onRetry={() => void transfer.refetch()} /> : <LoadingRows rows={3} />}
      </Screen>
    );
  }

  if (dispute.isSuccess) {
    return (
      <Screen title={t('dispute.sentTitle')} back footer={<Button label={t('common.done')} onPress={() => router.back()} />}>
        <Banner tone="success" title={t('dispute.sentTitle')} body={t('dispute.sentBody', { reference: dispute.data.reference })} />
        {reason === 'NOT_AUTHORISED' ? <Banner tone="danger" body={t('dispute.notAuthorisedHint', { provider: name })} /> : null}
      </Screen>
    );
  }

  const tooShort = description.trim().length < 10;
  const submit = () => {
    setTried(true);
    if (!reason || tooShort || dispute.isPending) return;
    dispute.mutate({ reason, description: description.trim() });
  };

  return (
    <Screen title={t('dispute.title')} back footer={<Button label={t('dispute.submit')} loading={dispute.isPending} disabled={dispute.isPending} onPress={submit} />}>
      <AppText>{t('dispute.body', { provider: name })}</AppText>
      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('dispute.reason')}</AppText>
        <ChoiceList label={t('dispute.reason')} value={reason} onChange={setReason} choices={REASONS.map((r) => ({ value: r, label: t(`dispute.reasons.${r}`) }))} />
        {tried && !reason ? (
          <AppText variant="meta" color="danger">
            {t('dispute.reasonRequired')}
          </AppText>
        ) : null}
      </View>
      {reason === 'NOT_AUTHORISED' ? <Banner tone="danger" body={t('dispute.notAuthorisedHint', { provider: name })} /> : null}
      <TextField
        label={t('dispute.description')}
        value={description}
        onChangeText={setDescription}
        multiline
        numberOfLines={4}
        maxLength={1000}
        helper={t('dispute.descriptionHelper')}
        error={tried && tooShort ? t('dispute.descriptionShort') : null}
        style={{ minHeight: 120, textAlignVertical: 'top' }}
      />
      {dispute.isError ? <Banner tone="danger" body={errorMessage(dispute.error, t)} /> : null}
    </Screen>
  );
}
