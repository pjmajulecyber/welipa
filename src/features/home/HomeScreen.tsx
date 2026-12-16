import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, RefreshControl, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Account } from '@/api/schemas';
import { AppText, Banner, Button, Card, ErrorState, LoadingRows, OfflineBanner } from '@/components';
import { FEATURE_WALLET } from '@/lib/features';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

import { useAccounts, useBalances, useProviderCapabilities, useProviders } from '../accounts/hooks';
import { useMe, useNotifications } from '../profile/hooks';
import { useTransfers } from '../transfers/hooks';
import { presentStatus } from '../transfers/status';
import { AccountCard } from './components/AccountCard';
import { AttentionCard } from './components/AttentionCard';
import { BalanceCard, type BalanceCardState } from './components/BalanceCard';
import { FirstRun } from './components/FirstRun';
import { HeaderBackground } from './components/HeaderBackground';
import { HomeHeader } from './components/HomeHeader';
import { HomeSheet } from './components/HomeSheet';
import { QuickActions, type QuickAction } from './components/QuickActions';
import { RawIcon } from './components/RawIcon';
import { WalletCard } from './components/WalletCard';

/** The reference screen has a 47 dp status bar. The web preview has none, so it reserves the same space. */
const WEB_PREVIEW_STATUS_BAR = 47;

type SheetKind = 'more' | 'wallet' | 'receive' | 'scan' | null;

export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { home, fonts, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // WEB PREVIEW ONLY: browsers report no top inset; keep the phone layout's status-bar space.
  const top = insets.top || (Platform.OS === 'web' ? WEB_PREVIEW_STATUS_BAR : 0);
  const hide = usePrefs((s) => s.hideBalances);
  const toggleHide = usePrefs((s) => s.toggleHideBalances);
  const [sheet, setSheet] = useState<SheetKind>(null);

  const me = useMe();
  const notifications = useNotifications();
  const providers = useProviders();
  const accountsQ = useAccounts();
  const transfersQ = useTransfers({ limit: 20 });
  const accounts = accountsQ.data;
  const caps = useProviderCapabilities((accounts ?? []).map((a) => a.providerId));
  const balances = useBalances(accounts);
  const [refreshing, setRefreshing] = useState(false);

  const accountMap = useMemo(() => new Map<string, Account>((accounts ?? []).map((a) => [a.id, a])), [accounts]);
  const attention = (transfersQ.data?.items ?? []).filter((tr) => presentStatus(tr.status).needsAttention);
  const currencies = Array.from(new Set((accounts ?? []).map((a) => a.currency)));
  const missingCurrencies = currencies.filter((c) => !balances.totals.some((g) => g.currency === c));
  const balancesLoading = balances.states.some((s) => s.isLoading);
  const unread = (notifications.data ?? []).filter((n) => !n.read).length;

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([balances.refreshAll(), transfersQ.refetch(), me.refetch(), notifications.refetch()]);
    } finally {
      setRefreshing(false);
    }
  };

  const goConnect = () => router.push('/accounts/connect');
  const goSend = () => router.push('/transfer');
  const first = me.data?.firstName ?? null;
  const last = me.data?.lastName ?? null;
  const fullName = [first, last].filter(Boolean).join(' ') || null;
  const initials = [first, last].map((n) => n?.trim().charAt(0) ?? '').join('').toUpperCase() || null;
  const isFirstRun = accountsQ.isSuccess && (accounts?.length ?? 0) === 0;

  const cardState: BalanceCardState = accountsQ.isPending
    ? 'loading'
    : accountsQ.isError
      ? 'error'
      : isFirstRun
        ? 'noAccounts'
        : balances.totals.length > 0
          ? 'ready'
          : balancesLoading
            ? 'loading'
            : 'error';

  const onQuick = (a: QuickAction) => {
    if (a === 'send') goSend();
    else if (a === 'activity') router.push('/activity');
    else setSheet(a);
  };

  const sheetProps =
    sheet === 'more'
      ? {
          title: t('home.moreTitle'),
          items: [
            { key: 'connect', label: t('home.moreConnect'), icon: 'link-outline' as const, onPress: () => {
              setSheet(null);
              goConnect();
            } },
            { key: 'receive', label: t('home.receiveMoney'), icon: 'download-outline' as const, onPress: () => setSheet('receive') },
            { key: 'scan', label: t('home.scanPay'), icon: 'qr-code-outline' as const, onPress: () => setSheet('scan') },
            { key: 'help', label: t('home.moreHelp'), icon: 'help-circle-outline' as const, onPress: () => {
              setSheet(null);
              router.push('/profile/help');
            } },
          ],
        }
      : sheet === 'wallet'
        ? { title: t('home.walletTitle'), body: t('home.walletBody') }
        : sheet === 'receive'
          ? { title: `${t('home.receiveMoney')}: ${t('home.comingSoon')}`, body: t('home.receiveBody') }
          : sheet === 'scan'
            ? { title: `${t('home.scanPay')}: ${t('home.comingSoon')}`, body: t('home.scanBody') }
            : { title: '' };

  const heading = { fontFamily: fonts.bold, fontSize: 15.5, lineHeight: 20, color: home.heading };

  return (
    <View style={{ flex: 1, backgroundColor: home.pageBg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={home.onHeader} colors={[colors.primary]} progressViewOffset={top} />}>
        <HeaderBackground width={width} top={top} />
        {/* Screen readers get a page heading; the design shows the logo instead. */}
        <AppText accessibilityRole="header" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
          {first ? t('home.greeting', { name: first }) : t('home.greetingNoName')}
        </AppText>
        <HomeHeader top={top} unread={unread} initials={initials} name={fullName} onBell={() => router.push('/profile/notifications')} onAvatar={() => router.push('/profile')} />

        <BalanceCard
          state={cardState}
          totals={balances.totals}
          missingCurrencies={missingCurrencies}
          hidden={hide}
          onToggleHide={toggleHide}
          onSend={goSend}
          onAdd={FEATURE_WALLET ? () => setSheet('wallet') : undefined}
          onMore={() => setSheet('more')}
        />

        <View style={{ paddingHorizontal: 15, gap: 7 }}>
          <View style={{ gap: 12, marginTop: 14 }}>
            <OfflineBanner />
            {attention.length > 0 ? (
              <View style={{ gap: 8 }}>
                <AppText accessibilityRole="header" style={heading}>
                  {t('home.needsAttention')}
                </AppText>
                {attention.map((tr) => (
                  <AttentionCard key={tr.id} transfer={tr} accounts={accountMap} providers={providers.byId} onOpen={() => router.push(`/activity/${tr.id}`)} />
                ))}
              </View>
            ) : null}
            {me.data && me.data.kycStatus !== 'APPROVED' ? (
              <Banner
                tone={me.data.kycStatus === 'REJECTED' ? 'danger' : 'info'}
                icon="id-card-outline"
                title={t(`kyc.status.${me.data.kycStatus}`)}
                body={t('kyc.banner')}
                action={<Button variant="secondary" block={false} compact label={t('kyc.bannerAction')} onPress={() => router.push('/kyc')} />}
              />
            ) : null}
            {balances.anyError ? <Banner tone="neutral" body={t('state.partial')} /> : null}
          </View>

          {isFirstRun ? (
            <View style={{ marginTop: 6 }}>
              <FirstRun onConnect={goConnect} />
            </View>
          ) : (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6, marginBottom: 9 }}>
                <AppText accessibilityRole="header" style={heading}>
                  {t('home.accounts')}
                </AppText>
                <Pressable
                  onPress={() => router.push('/accounts')}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.manageAll')}
                  hitSlop={{ top: 14, bottom: 14, left: 8 }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 5, opacity: pressed ? 0.7 : 1 })}>
                  <AppText style={{ fontFamily: fonts.semibold, fontSize: 13.5, lineHeight: 18, color: home.link }}>{t('home.manageAll')}</AppText>
                  <RawIcon name="arrow-forward" size={17} color={home.link} />
                </Pressable>
              </View>
              {accountsQ.isPending ? (
                <Card padded={false}>
                  <LoadingRows rows={3} />
                </Card>
              ) : accountsQ.isError ? (
                <ErrorState body={t('home.accountsError')} onRetry={() => void accountsQ.refetch()} />
              ) : (
                balances.states.map((s) => (
                  <AccountCard
                    key={s.account.id}
                    state={s}
                    provider={providers.byId.get(s.account.providerId)}
                    providerCaps={caps.get(s.account.providerId)}
                    onPress={() => router.push(`/accounts/${s.account.id}`)}
                  />
                ))
              )}
            </>
          )}

          {FEATURE_WALLET ? <WalletCard onPress={() => setSheet('wallet')} /> : null}

          {!isFirstRun ? (
            <Pressable
              onPress={goConnect}
              accessibilityRole="button"
              accessibilityLabel={t('home.connectAnother')}
              hitSlop={{ top: 7, bottom: 7 }}
              style={({ pressed }) => ({
                marginTop: 6,
                minHeight: 34,
                borderRadius: 17,
                borderWidth: 1.2,
                borderColor: home.outlineBorder,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 9,
                paddingHorizontal: 12,
                paddingVertical: 6,
                opacity: pressed ? 0.7 : 1,
              })}>
              <RawIcon name="link-outline" size={20} color={home.outlineInk} />
              <AppText style={{ fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 17, color: home.outlineInk, flexShrink: 1 }}>{t('home.connectAnother')}</AppText>
            </Pressable>
          ) : null}

          <AppText accessibilityRole="header" style={[heading, { marginTop: 16, marginBottom: 9 }]}>
            {t('home.quickActions')}
          </AppText>
          <QuickActions onPress={onQuick} />
        </View>
      </ScrollView>

      <HomeSheet visible={sheet !== null} onClose={() => setSheet(null)} {...sheetProps} />
    </View>
  );
}
