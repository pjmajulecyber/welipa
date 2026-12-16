import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { AppText, Card, Divider, EmptyState, ErrorState, LoadingRows, Screen, SectionHeader } from '@/components';
import { useTheme } from '@/theme';

import { useProviders } from '../../accounts/hooks';
import { RawIcon, type RawIconName } from '../../home/components/RawIcon';
import { useTransferDraft } from '../../transfers/draft';
import { useWallet } from '../../wallet/hooks';
import { RecipientRow } from '../components/RecipientRow';
import { useBeneficiaries } from '../hooks';

type Action = { key: string; label: string; sub: string; icon: RawIconName; bg: string; ink: string; onPress?: () => void; reason?: string };

/** The Payments tab: every way to move money, in one place. */
export function PaymentsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { home, space, colors, radius } = useTheme();
  const wallet = useWallet();
  const beneficiaries = useBeneficiaries();
  const providers = useProviders();

  const startSend = () => {
    useTransferDraft.getState().reset();
    router.push('/transfer');
  };
  const walletOffered = !!wallet.data;
  const actions: Action[] = [
    { key: 'send', label: t('payments.send'), sub: t('payments.sendSub'), icon: 'paper-plane-outline', bg: home.quickSendBg, ink: home.quickSendIcon, onPress: startSend },
    { key: 'receive', label: t('payments.receive'), sub: t('payments.receiveSub'), icon: 'download-outline', bg: home.quickReceiveBg, ink: home.quickReceiveIcon, onPress: () => router.push('/receive') },
    { key: 'scan', label: t('payments.scan'), sub: t('payments.scanSub'), icon: 'qr-code-outline', bg: home.quickScanBg, ink: home.quickScanIcon, onPress: () => router.push('/scan') },
    { key: 'merchant', label: t('payments.merchant'), sub: t('payments.merchantSub'), icon: 'storefront-outline', bg: home.quickActivityBg, ink: home.quickActivityIcon, onPress: () => router.push('/pay') },
    {
      key: 'add',
      label: t('payments.addMoney'),
      sub: t('payments.addMoneySub'),
      icon: 'add-circle-outline',
      bg: home.quickReceiveBg,
      ink: home.quickReceiveIcon,
      // Capabilities decide: no wallet from the backend, no top-up (the reason is shown instead).
      onPress: walletOffered ? () => router.push('/wallet/add') : undefined,
      reason: wallet.isSuccess && !walletOffered ? t('payments.walletUnavailable') : undefined,
    },
  ];

  const recent = [...(beneficiaries.data ?? [])].sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '')).slice(0, 4);

  return (
    <Screen title={t('payments.title')} onRefresh={() => void Promise.allSettled([wallet.refetch(), beneficiaries.refetch()])}>
      <AppText color="muted">{t('payments.intro')}</AppText>
      <Card padded={false}>
        {actions.map((a, i) => (
          <View key={a.key}>
            {i > 0 ? <Divider inset={space[4]} /> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={a.label}
              accessibilityHint={a.reason ?? a.sub}
              accessibilityState={{ disabled: !a.onPress }}
              disabled={!a.onPress}
              onPress={a.onPress}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], backgroundColor: pressed ? colors.surfaceAlt : 'transparent', opacity: a.onPress ? 1 : 0.6 })}>
              <View style={{ width: 44, height: 44, borderRadius: radius.control, backgroundColor: a.bg, alignItems: 'center', justifyContent: 'center' }}>
                <RawIcon name={a.icon} size={22} color={a.ink} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText weight="semibold">{a.label}</AppText>
                <AppText variant="meta" color="muted">
                  {a.reason ?? a.sub}
                </AppText>
              </View>
              {a.onPress ? <RawIcon name="chevron-forward" size={18} color={colors.muted} /> : null}
            </Pressable>
          </View>
        ))}
      </Card>

      <SectionHeader title={t('payments.recentTitle')} actionLabel={recent.length > 0 ? t('payments.allRecipients') : undefined} onAction={() => router.push('/transfer/recipients')} />
      {beneficiaries.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={2} />
        </Card>
      ) : beneficiaries.isError ? (
        <ErrorState body={t('payments.recentError')} onRetry={() => void beneficiaries.refetch()} />
      ) : recent.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="people-outline" title={t('payments.recentTitle')} body={t('payments.recentEmpty')} />
        </Card>
      ) : (
        <Card padded={false}>
          {recent.map((b, i) => (
            <View key={b.id}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <RecipientRow
                b={b}
                provider={providers.byId.get(b.providerId)}
                onPress={() => {
                  useTransferDraft.getState().presetDestination({ type: 'BENEFICIARY', beneficiaryId: b.id });
                  router.push('/transfer');
                }}
              />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
