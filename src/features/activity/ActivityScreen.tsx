import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, View } from 'react-native';

import { useApi } from '@/api/ApiProvider';
import type { Transfer, TransferFilter } from '@/api/schemas';
import { AppText, Banner, Button, Card, Chip, Divider, EmptyState, ErrorState, LoadingRows, Screen, TextField } from '@/components';
import { dayKey, dayLabel } from '@/lib/dates';
import { logger } from '@/lib/logger';
import { sharePdf } from '@/lib/pdf';
import { useTheme } from '@/theme';

import { destinationName } from '../transfers/names';
import { sourceName, useSourceLookup } from '../payments/sources';
import { TransferRow, transferTitle } from '../transfers/components/TransferRow';
import { useTransferHistory } from '../transfers/hooks';
import { type ActivityFilter, matchesFilter } from '../transfers/status';
import { CATEGORIES, CATEGORY_FILTER, PERIODS, periodStart, type ActivityCategory, type ActivityPeriod } from './categories';
import { activityStatementHtml, fetchForExport } from './export';

const STATUSES: ActivityFilter[] = ['all', 'inProgress', 'checking', 'completed', 'notCompleted'];

export function ActivityScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const api = useApi();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('all');
  const [period, setPeriod] = useState<ActivityPeriod>('any');
  const [status, setStatus] = useState<ActivityFilter>('all');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const lookup = useSourceLookup();

  // Category and dates are filtered by the backend, so paging stays correct.
  const serverFilter = useMemo<TransferFilter>(() => {
    const from = periodStart(period, new Date());
    return { ...CATEGORY_FILTER[category], ...(from ? { from: from.toISOString() } : {}) };
  }, [category, period]);
  const history = useTransferHistory(q, serverFilter);

  // Search on the server, after the customer pauses typing.
  useEffect(() => {
    const id = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(id);
  }, [search]);

  const all = useMemo(() => history.data?.pages.flatMap((p) => p.items) ?? [], [history.data]);
  const items = all.filter((tr) => matchesFilter(tr.status, status));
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

  const method = (tr: Transfer) => (tr.direction === 'IN' ? '' : sourceName(tr, lookup));
  const filtered = q !== '' || category !== 'all' || period !== 'any' || status !== 'all';
  const clear = () => {
    setSearch('');
    setQ('');
    setCategory('all');
    setPeriod('any');
    setStatus('all');
  };

  const onExport = async () => {
    setExporting(true);
    setExportError(false);
    try {
      const { items: rows, truncated } = await fetchForExport(api, { ...serverFilter, ...(q ? { q } : {}) });
      const kept = rows.filter((tr) => matchesFilter(tr.status, status));
      const html = activityStatementHtml(
        kept.map((tr) => ({ tr, title: transferTitle(tr, destinationName(tr, lookup.accounts, lookup.providers), t), method: method(tr) || t(`activity.kind.${tr.kind}`) })),
        { filterLabel: `${t(`activity.category.${category}`)} · ${t(`activity.filter.${status}`)}`, periodLabel: t(`activity.period.${period}`), truncated },
        t,
      );
      await sharePdf(html, t('activity.export.title'));
    } catch (e) {
      logger.warn('activity export failed', { reason: e instanceof Error ? e.message : 'unknown' });
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const chips = <T extends string>(values: readonly T[], value: T, set: (v: T) => void, label: (v: T) => string, a11y: string) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }} accessibilityLabel={a11y}>
      {values.map((v) => (
        <Chip key={v} label={label(v)} selected={value === v} onPress={() => set(v)} />
      ))}
    </ScrollView>
  );

  return (
    <Screen title={t('activity.title')} onRefresh={() => void history.refetch()}>
      <TextField label={t('activity.search')} value={search} onChangeText={setSearch} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />
      {chips(CATEGORIES, category, setCategory, (c) => t(`activity.category.${c}`), t('activity.categoryLabel'))}
      {chips(PERIODS, period, setPeriod, (p) => t(`activity.period.${p}`), t('activity.periodLabel'))}
      {chips(STATUSES, status, setStatus, (s) => t(`activity.filter.${s}`), t('activity.statusLabel'))}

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
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] }}>
            <AppText variant="meta" color="muted" accessibilityLiveRegion="polite">
              {t('activity.count', { count: items.length })}
            </AppText>
            <Button label={t('activity.export.button')} icon="download-outline" variant="ghost" compact block={false} loading={exporting} onPress={() => void onExport()} />
          </View>
          {exportError ? <Banner tone="danger" body={t('activity.export.error')} /> : null}
          {Platform.OS === 'web' && exporting ? <AppText variant="meta" color="muted">{t('receipt.webHint')}</AppText> : null}
          {history.isError ? <Banner tone="neutral" body={t('state.partial')} /> : null}
          {groups.map((g) => (
            <View key={g.key} style={{ gap: space[2] }}>
              <AppText variant="subheading" accessibilityRole="header">
                {g.label}
              </AppText>
              <Card padded={false}>
                {g.items.map((tr, i) => (
                  <View key={tr.id}>
                    {i > 0 ? <Divider inset={space[4]} /> : null}
                    <TransferRow transfer={tr} accounts={lookup.accounts} providers={lookup.providers} method={method(tr)} onPress={() => router.push(`/activity/${tr.id}`)} />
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
