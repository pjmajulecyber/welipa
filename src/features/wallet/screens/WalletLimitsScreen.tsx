import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, Divider, ErrorState, ListRow, LoadingRows, Screen } from '@/components';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme';

import { useWalletLimits } from '../hooks';

/** Wallet limits exactly as the issuer reports them, including how much of each is used. */
export function WalletLimitsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const limits = useWalletLimits();
  const l = limits.data;

  return (
    <Screen title={t('wallet.limitsTitle')} back onRefresh={() => void limits.refetch()}>
      <AppText color="muted">{t('wallet.limitsIntro')}</AppText>
      {limits.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      ) : limits.isError || !l ? (
        <ErrorState body={t('wallet.limitsError')} onRetry={() => void limits.refetch()} />
      ) : (
        <>
          <AppText weight="semibold">{t('wallet.tierLabel', { tier: t(`wallet.tier.${l.tier}`) })}</AppText>
          <Card padded={false}>
            {l.limits.map((x, i) => (
              <View key={`${x.period}-${x.currency}`}>
                {i > 0 ? <Divider inset={space[4]} /> : null}
                <ListRow
                  title={`${t(`wallet.limit.${x.period}`)} · ${x.currency}`}
                  subtitle={x.used !== null ? t('wallet.limitUsed', { used: formatMoney(x.used, x.currency), max: formatMoney(x.max, x.currency) }) : t('wallet.limitMax', { max: formatMoney(x.max, x.currency) })}
                />
              </View>
            ))}
          </Card>
          {l.nextTier ? (
            <Banner tone="info" icon="id-card-outline" body={t('wallet.raiseLimits')} action={<Button variant="secondary" compact block={false} label={t('wallet.verifyAction')} onPress={() => router.push('/kyc')} />} />
          ) : null}
        </>
      )}
    </Screen>
  );
}
