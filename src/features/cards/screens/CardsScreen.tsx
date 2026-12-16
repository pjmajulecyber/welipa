import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, EmptyState, ErrorState, ListRow, Screen, Skeleton } from '@/components';
import { useTheme } from '@/theme';

import { CardTile } from '../components/CardTile';
import { useCards } from '../hooks';

export function CardsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const cards = useCards();
  const list = [...(cards.data ?? [])].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

  return (
    <Screen
      title={t('cards.title')}
      onRefresh={() => void cards.refetch()}
      footer={cards.isSuccess && list.length > 0 ? <Button label={t('cards.add')} icon="add" variant="secondary" onPress={() => router.push('/cards/add')} /> : undefined}>
      <AppText color="muted">{t('cards.intro')}</AppText>
      {cards.isPending ? (
        <View style={{ gap: space[3] }}>
          <Skeleton height={132} />
          <Skeleton height={132} />
        </View>
      ) : cards.isError ? (
        <ErrorState body={t('cards.loadError')} onRetry={() => void cards.refetch()} />
      ) : list.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="card-outline" title={t('cards.emptyTitle')} body={t('cards.emptyBody')} action={{ label: t('cards.add'), onPress: () => router.push('/cards/add') }} />
        </Card>
      ) : (
        <View style={{ gap: space[3] }}>
          {list.map((c) => (
            <CardTile key={c.id} card={c} onPress={() => router.push(`/cards/${c.id}`)} />
          ))}
        </View>
      )}
      <Card padded={false}>
        <ListRow title={t('cards.preferences')} subtitle={t('cards.preferencesSub')} onPress={() => router.push('/cards/preferences')} chevron />
      </Card>
      <Banner tone="neutral" icon="lock-closed-outline" body={t('cards.safety')} />
    </Screen>
  );
}
