import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutAnimation, Platform, Pressable, ScrollView, UIManager, View } from 'react-native';

import { AppText, Button, Card, Chip, ChoiceList, EmptyState, ErrorState, Icon, LoadingRows, Monogram, OfflineBanner, Screen, TextField, type Choice } from '@/components';
import { useMe } from '@/features/profile/hooks';
import { StatusPill } from '@/features/providers/components/StatusPill';
import { useDirectory } from '@/features/providers/hooks';
import { countByCategory, popularProviders, searchProviders } from '@/features/providers/search';
import { canConnect, type DiscoveryStatus } from '@/features/providers/status';
import { CATEGORIES, COUNTRIES, type CountryCode, type DirectoryProvider, type ProviderCategory } from '@/features/providers/types';
import { noBreak } from '@/lib/text';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { useTheme } from '@/theme';

import { useConnectDraft } from '../connectDraft';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) UIManager.setLayoutAnimationEnabledExperimental(true);

type CategoryFilter = ProviderCategory | 'ALL';

/**
 * Step 1 of connecting an account: discover a provider. The directory lists every licensed institution
 * we know of; only those the backend can connect are selectable. Nothing here implies an integration.
 */
export function ConnectProviderScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const me = useMe();
  const dir = useDirectory();
  const providerId = useConnectDraft((s) => s.providerId);
  const setProvider = useConnectDraft((s) => s.setProvider);

  const homeCountry: CountryCode = me.data?.country ?? 'KE';
  const [countryPick, setCountryPick] = useState<CountryCode | null>(null);
  const country = countryPick ?? homeCountry;
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);

  const animate = () => {
    if (!reducedMotion) LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeInEaseOut', 'opacity'));
  };
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    animate();
    set(v);
  };

  const searching = query.trim().length > 0;
  const counts = useMemo(() => countByCategory(dir.entries, country), [dir.entries, country]);
  const results = useMemo(
    () => (searching ? searchProviders(dir.entries, query, { category, preferCountry: country }) : []),
    [searching, dir.entries, query, category, country],
  );
  const popular = useMemo(() => popularProviders(dir.entries, country, category), [dir.entries, country, category]);
  const all = useMemo(() => searchProviders(dir.entries, '', { country, category }), [dir.entries, country, category]);
  // With no popular picks (e.g. microfinance), go straight to the A–Z list.
  const listAll = showAll || popular.length === 0;

  const connectable = (p: DirectoryProvider | undefined) => !!p && canConnect(dir.statusOf(p));
  const selected = dir.entries.find((p) => p.id === providerId);

  const toChoice = (p: DirectoryProvider, withCountry: boolean): Choice<string> => {
    const status: DiscoveryStatus = dir.statusOf(p);
    const meta = withCountry ? t('directory.rowMeta', { category: t(`directory.categoryOne.${p.category}`), country: t(`directory.country.${p.country}`) }) : t(`directory.categoryOne.${p.category}`);
    return {
      value: p.id,
      label: noBreak(p.displayName),
      description: meta,
      disabled: !canConnect(status),
      // "Coming soon" is explained once below the list; repeating it on every row would bury the names.
      disabledReason: status === 'TEMPORARILY_UNAVAILABLE' ? t('connect.providerDown') : undefined,
      dimWhenDisabled: false,
      leading: <Monogram provider={{ id: p.id, shortName: p.displayName, kind: p.category === 'MOBILE_MONEY' ? 'MOBILE_MONEY' : 'BANK' }} size={40} fallback="icon" />,
      trailing: <StatusPill status={status} />,
      accessibilityExtra: status === 'COMING_SOON' ? `${t('directory.status.COMING_SOON')}. ${t('directory.comingSoonReason')}` : t(`directory.status.${status}`),
    };
  };
  const list = (items: DirectoryProvider[], label: string, withCountry = false) => (
    <ChoiceList label={label} value={connectable(selected) ? providerId : null} onChange={setProvider} choices={items.map((p) => toChoice(p, withCountry))} />
  );

  const countryName = t(`directory.country.${country}`);
  const requestHref = { pathname: '/accounts/connect/request', params: { name: query.trim(), country, category: category === 'ALL' ? '' : category } } as const;

  return (
    <Screen
      title={t('connect.title')}
      back
      footer={
        <View style={{ gap: space[2] }}>
          {selected ? (
            <Button variant="ghost" compact label={t('providerDetail.about', { name: noBreak(selected.displayName) })} onPress={() => router.push(`/providers/${selected.id}`)} />
          ) : null}
          <Button label={t('common.continue')} disabled={!connectable(selected)} onPress={() => router.push('/accounts/connect/details')} />
        </View>
      }>
      <AppText variant="meta" color="muted">
        {t('connect.step', { n: 1 })}
      </AppText>
      <OfflineBanner />

      <TextField
        label={t('directory.searchLabel')}
        placeholder={t('directory.searchPlaceholder')}
        value={query}
        onChangeText={change(setQuery)}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        prefix={<Icon name="search" size={18} color="muted" />}
        suffix={
          searching ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t('directory.clearSearch')} hitSlop={12} onPress={() => change(setQuery)('')}>
              <Icon name="close-circle" size={20} color="muted" />
            </Pressable>
          ) : null
        }
      />

      <View style={{ gap: space[2] }}>
        <AppText weight="semibold" nativeID="country-filter">
          {t('directory.countryLabel')}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
          {[homeCountry, ...COUNTRIES.filter((c) => c !== homeCountry)].map((c) => (
            <Chip
              key={c}
              label={t(`directory.country.${c}`)}
              selected={c === country}
              onPress={() => {
                change(setCountryPick)(c);
                setShowAll(false);
              }}
            />
          ))}
        </ScrollView>
      </View>

      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('directory.categoryLabel')}</AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2] }}>
          {(['ALL', ...CATEGORIES] as const).map((c) => {
            const label = t(`directory.category.${c}`);
            return (
              <Chip
                key={c}
                label={searching ? label : t('directory.chipCount', { label, count: counts[c] })}
                selected={c === category}
                onPress={() => {
                  change(setCategory)(c);
                  setShowAll(false);
                }}
              />
            );
          })}
        </ScrollView>
      </View>

      {dir.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={5} />
        </Card>
      ) : (
        <>
          {/* The directory is bundled, so it still shows if the backend list fails; nothing can be connected then. */}
          {dir.isError ? <ErrorState onRetry={() => void dir.refetch()} /> : null}

          {searching ? (
            results.length === 0 ? (
              <EmptyState icon="search" title={t('directory.noResults', { query: query.trim() })} body={t('directory.noResultsBody')} />
            ) : (
              <View style={{ gap: space[2] }}>
                <AppText variant="meta" color="muted" accessibilityLiveRegion="polite">
                  {t('directory.results', { count: results.length, query: query.trim() })}
                </AppText>
                {list(results, t('directory.searchLabel'), true)}
              </View>
            )
          ) : all.length === 0 ? (
            <EmptyState
              icon="business-outline"
              title={t('directory.emptyCategory', { category: t(`directory.category.${category}`).toLowerCase(), country: countryName })}
              body={t('directory.emptyCategoryBody')}
            />
          ) : (
            <View style={{ gap: space[2] }}>
              <AppText variant="subheading" accessibilityRole="header">
                {listAll ? t('directory.allIn', { country: countryName }) : t('directory.popularIn', { country: countryName })}
              </AppText>
              {list(listAll ? all : popular, countryName)}
              {popular.length > 0 && all.length > popular.length ? (
                <Button
                  variant="secondary"
                  label={showAll ? t('directory.showLess') : t('directory.viewAll', { count: all.length })}
                  onPress={() => change(setShowAll)(!showAll)}
                />
              ) : null}
            </View>
          )}

          <AppText variant="meta" color="muted">
            {t('directory.disclaimer', { status: t(`directory.status.${dir.isMock ? 'AVAILABLE_IN_DEMO' : 'CONNECTION_SUPPORTED'}`) })}
          </AppText>

          <Card style={{ gap: space[2] }}>
            <AppText weight="semibold">{t('directory.cantFind')}</AppText>
            <AppText color="muted">{t('directory.cantFindBody')}</AppText>
            <Button variant="secondary" icon="add" label={t('directory.requestButton')} onPress={() => router.push(requestHref)} />
          </Card>
        </>
      )}
    </Screen>
  );
}
