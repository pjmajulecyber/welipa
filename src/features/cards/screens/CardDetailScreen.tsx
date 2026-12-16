import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Banner, Button, Card, ConfirmDialog, Divider, EmptyState, ErrorState, LoadingRows, Screen } from '@/components';
import { formatDate } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { cardName } from '../../payments/sources';
import { DetailRow } from '../../transfers/components/DetailRow';
import { CardTile } from '../components/CardTile';
import { cardExpiry } from '../format';
import { useCards, useRemoveCard, useSetDefaultCard } from '../hooks';

export function CardDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const cards = useCards();
  const setDefault = useSetDefaultCard();
  const remove = useRemoveCard();
  const [confirm, setConfirm] = useState(false);
  const card = cards.data?.find((c) => c.id === id);

  if (cards.isPending) {
    return (
      <Screen title={t('cards.detailTitle')} back>
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      </Screen>
    );
  }
  if (cards.isError) {
    return (
      <Screen title={t('cards.detailTitle')} back>
        <ErrorState body={t('cards.loadError')} onRetry={() => void cards.refetch()} />
      </Screen>
    );
  }
  if (!card) {
    return (
      <Screen title={t('cards.detailTitle')} back>
        <Card padded={false}>
          <EmptyState icon="card-outline" title={t('cards.notFound')} />
        </Card>
      </Screen>
    );
  }

  const name = cardName(card);
  const onRemove = async () => {
    try {
      await remove.mutateAsync(card.id);
      setConfirm(false);
      router.back();
    } catch {
      setConfirm(false);
    }
  };

  return (
    <Screen title={name} back>
      <CardTile card={card} />
      <Card padded={false}>
        <DetailRow label={t('cards.number')} value={`•••• ${card.last4}`} />
        <Divider inset={space[4]} />
        <DetailRow label={t('cards.type')} value={t(`cards.funding.${card.funding}`)} />
        <Divider inset={space[4]} />
        <DetailRow label={t('cards.issuer')} value={card.issuerName ?? '—'} />
        <Divider inset={space[4]} />
        <DetailRow label={t('cards.expiry')} value={cardExpiry(card)} />
        <Divider inset={space[4]} />
        <DetailRow label={t('cards.statusLabel')} value={t(`cards.status.${card.status}`)} />
        <Divider inset={space[4]} />
        <DetailRow label={t('cards.added')} value={formatDate(new Date(card.addedAt), t)} />
      </Card>
      {card.isDefault ? (
        <AppText color="muted">{t('cards.isDefault')}</AppText>
      ) : card.status !== 'ACTIVE' ? (
        <AppText color="muted">{t('cards.notActive')}</AppText>
      ) : (
        <Button label={t('cards.makeDefault')} variant="secondary" loading={setDefault.isPending} onPress={() => setDefault.mutate(card.id)} />
      )}
      {setDefault.isError ? <Banner tone="danger" body={errorMessage(setDefault.error, t)} /> : null}
      <Button label={t('cards.remove')} variant="ghost" icon="trash-outline" onPress={() => setConfirm(true)} />
      {remove.isError ? <Banner tone="danger" body={errorMessage(remove.error, t)} /> : null}
      <Banner tone="neutral" icon="lock-closed-outline" body={t('cards.safety')} />
      <ConfirmDialog
        visible={confirm}
        title={t('cards.removeTitle')}
        body={t('cards.removeBody', { card: name })}
        confirmLabel={t('cards.remove')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        onConfirm={() => void onRemove()}
        onCancel={() => setConfirm(false)}
      />
    </Screen>
  );
}
