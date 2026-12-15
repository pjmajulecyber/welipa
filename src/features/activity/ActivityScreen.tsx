import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import type { Account, Transfer } from '@/api/schemas';
import { AppText, Button, Card, Chip, Divider, EmptyState, ErrorState, LoadingRows, Screen, TextField } from '@/components';
import { dayKey, dayLabel } from '@/lib/dates';
import { useTheme } from '@/theme';

import { useAccounts, useProviders } from '../accounts/hooks';
import { TransferRow } from '../transfers/components/TransferRow';
import { useTransferHistory } from '../transfers/hooks';
import { type ActivityFilter, matchesFilter } from '../transfers/status';

const FILTERS: ActivityFilter[] = ['all', 'inProgress', 'checking', 'completed', 'notCompleted'];

export function ActivityScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const accountsQ = useAccounts();
  const providers = useProviders();
  const history = useTransferHistory(q);

  // Search on the server, after the customer pauses typing.
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const accounts = useMemo(() => new Map<string, Account>((accountsQ.data ?? []).map((a) => [a.id, a])), [accountsQ.data]);
  const all = useMemo(() => history.data?.pages.flatMap((p) => p.items) ?? [], [history.data]);
  const items = all.filter((tr) => matchesFilter(tr.status, filter));
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Transfer[] }[] = [];
    for (const tr of items) {
      const key = dayKey(tr.createdAt);
      const last = out[out.length - 1];
      if (last && last.key === key) last.items.push(tr);
      else out.push({ key, label: dayLabel(tr.createdAt, t), items: [tr] });
    }
    return out;
  }, [items, t]);

  const filtered = q !== '' || filter !== 'all';
  const clear = () => {
    setSearch('');
    setQ('');
    setFilter('all');
  };

  return (
    <Screen title={t('activity.title')} onRefresh={() => void history.refetch()}>
      <TextField label={t('activity.search')} value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
        {FILTERS.map((f) => (
          <Chip key={f} label={t(`activity.filter.${f}`)} selected={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>

      {history.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      ) : history.isError && all.length === 0 ? (
        <ErrorState body={t('activity.loadError')} onRetry={() => void history.refetch()} />
      ) : items.length === 0 ? (
        <Card padded={false}>
          {filtered ? (
            <EmptyState icon="search-outline" title={t('activity.noResults')} action={{ label: t('activity.clearFilters'), onPress: clear }} />
          ) : (
            <EmptyState icon="swap-horizontal" title={t('activity.emptyTitle')} body={t('activity.emptyBody')} />
          )}
        </Card>
      ) : (
        <>
          <AppText variant="meta" color="muted" accessibilityLiveRegion="polite">
            {t('activity.count', { count: items.length })}
          </AppText>
          {groups.map((g) => (
            <View key={g.key} style={{ gap: space[2] }}>
              <AppText variant="subheading" accessibilityRole="header">
                {g.label}
              </AppText>
              <Card padded={false}>
                {g.items.map((tr, i) => (
                  <View key={tr.id}>
                    {i > 0 ? <Divider inset={space[4]} /> : null}
                    <TransferRow transfer={tr} accounts={accounts} providers={providers.byId} onPress={() => router.push(`/activity/${tr.id}`)} />
                  </View>
                ))}
              </Card>
            </View>
          ))}
          {history.hasNextPage ? (
            <Button variant="secondary" label={t('activity.loadMore')} loading={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()} />
          ) : null}
        </>
      )}
    </Screen>
  );
}
