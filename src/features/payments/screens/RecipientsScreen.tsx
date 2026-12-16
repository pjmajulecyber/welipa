import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Beneficiary } from '@/api/schemas';
import { Banner, Card, ConfirmDialog, Divider, EmptyState, ErrorState, IconButton, LoadingRows, Screen, SectionHeader } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useProviders } from '../../accounts/hooks';
import { useTransferDraft } from '../../transfers/draft';
import { RecipientRow } from '../components/RecipientRow';
import { useBeneficiaries, useDeleteBeneficiary } from '../hooks';

/** Saved and recent recipients. Identifiers are masked by the backend; the full number never reaches the app. */
export function RecipientsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const list = useBeneficiaries();
  const providers = useProviders();
  const remove = useDeleteBeneficiary();
  const [pending, setPending] = useState<Beneficiary | null>(null);

  const send = (b: Beneficiary) => {
    useTransferDraft.getState().presetDestination({ type: 'BENEFICIARY', beneficiaryId: b.id });
    router.push('/transfer');
  };
  const saved = (list.data ?? []).filter((b) => b.saved);
  const recent = (list.data ?? []).filter((b) => !b.saved).sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''));

  const section = (title: string, items: Beneficiary[]) =>
    items.length === 0 ? null : (
      <View>
        <SectionHeader title={title} />
        <Card padded={false}>
          {items.map((b, i) => (
            <View key={b.id}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <RecipientRow b={b} provider={providers.byId.get(b.providerId)} onPress={() => send(b)} />
                </View>
                <IconButton icon="trash-outline" label={t('recipients.remove', { name: b.name ?? b.maskedIdentifier })} onPress={() => setPending(b)} />
              </View>
            </View>
          ))}
        </Card>
      </View>
    );

  return (
    <Screen title={t('recipients.title')} back onRefresh={() => void list.refetch()}>
      {list.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      ) : list.isError ? (
        <ErrorState body={t('payments.recentError')} onRetry={() => void list.refetch()} />
      ) : saved.length + recent.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="people-outline" title={t('recipients.title')} body={t('payments.recentEmpty')} />
        </Card>
      ) : (
        <>
          {section(t('recipients.saved'), saved)}
          {section(t('recipients.recent'), recent)}
        </>
      )}
      {remove.isError ? <Banner tone="danger" body={errorMessage(remove.error, t)} /> : null}
      <ConfirmDialog
        visible={!!pending}
        title={t('recipients.removeTitle')}
        body={t('recipients.removeBody', { name: pending?.name ?? pending?.maskedIdentifier ?? '' })}
        confirmLabel={t('recipients.removeConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        onConfirm={() => pending && remove.mutate(pending.id, { onSettled: () => setPending(null) })}
        onCancel={() => setPending(null)}
      />
    </Screen>
  );
}
