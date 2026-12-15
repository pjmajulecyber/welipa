import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, ErrorState, Icon, LoadingRows, Screen, type IconName } from '@/components';
import { useTheme, type ColorTokens } from '@/theme';

import { useKycStatus } from './hooks';

/** Entry point for identity verification: shows intro, progress or outcome depending on status. */
export function KycStatusScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const q = useKycStatus();
  const s = q.data;

  if (q.isPending) {
    return (
      <Screen title={t('kyc.title')} back>
        <LoadingRows rows={2} />
      </Screen>
    );
  }
  if (q.isError || !s) {
    return (
      <Screen title={t('kyc.title')} back>
        <ErrorState onRetry={() => void q.refetch()} />
      </Screen>
    );
  }

  const outcome = (icon: IconName, color: keyof ColorTokens, title: string, body: string | null, footer?: React.ReactNode) => (
    <Screen title={t('kyc.title')} back footer={footer} onRefresh={() => void q.refetch()} refreshing={q.isRefetching}>
      <View style={{ alignItems: 'center', paddingVertical: space[4] }}>
        <Icon name={icon} size={56} color={color} />
      </View>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {body ? <AppText>{body}</AppText> : null}
      {s.caseId ? (
        <AppText variant="meta" color="muted" tabular>
          {t('kyc.caseRef', { ref: s.caseId })}
        </AppText>
      ) : null}
    </Screen>
  );

  switch (s.status) {
    case 'SUBMITTED':
      return outcome('cloud-done-outline', 'pending', t('kyc.submittedTitle'), t('kyc.submittedBody'), <Button variant="secondary" label={t('kyc.goHome')} onPress={() => router.replace('/')} />);
    case 'UNDER_REVIEW':
      return outcome('hourglass-outline', 'pending', t('kyc.reviewTitle'), t('kyc.submittedBody'), <Button variant="secondary" label={t('kyc.goHome')} onPress={() => router.replace('/')} />);
    case 'APPROVED':
      return outcome('shield-checkmark', 'success', t('kyc.approvedTitle'), t('kyc.approvedBody'), <Button label={t('kyc.goHome')} onPress={() => router.replace('/')} />);
    case 'REJECTED':
      return (
        <Screen title={t('kyc.title')} back footer={<Button label={t('kyc.tryAgain')} onPress={() => router.push('/kyc/details')} />}>
          <View style={{ alignItems: 'center', paddingVertical: space[4] }}>
            <Icon name="close-circle" size={56} color="danger" />
          </View>
          <AppText variant="heading" accessibilityRole="header">
            {t('kyc.rejectedTitle')}
          </AppText>
          {s.rejectionReason ? <Banner tone="danger" body={t('kyc.rejectedReason', { reason: s.rejectionReason })} /> : null}
          {s.caseId ? (
            <AppText variant="meta" color="muted" tabular>
              {t('kyc.caseRef', { ref: s.caseId })}
            </AppText>
          ) : null}
        </Screen>
      );
    default:
      return (
        <Screen
          title={t('kyc.title')}
          back
          footer={<Button label={s.status === 'IN_PROGRESS' ? t('common.continue') : t('kyc.start')} onPress={() => router.push(s.status === 'IN_PROGRESS' ? '/kyc/documents' : '/kyc/details')} />}>
          <AppText>{t('kyc.intro')}</AppText>
          <Card style={{ gap: space[3] }}>
            {[t('kyc.need1'), t('kyc.need2')].map((n, i) => (
              <View key={n} style={{ flexDirection: 'row', gap: space[3] }}>
                <Icon name={i === 0 ? 'id-card-outline' : 'sunny-outline'} color="primary" />
                <AppText style={{ flex: 1 }}>{n}</AppText>
              </View>
            ))}
          </Card>
        </Screen>
      );
  }
}
