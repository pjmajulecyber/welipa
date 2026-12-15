import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { AppNotification } from '@/api/schemas';
import { AppText, Card, Divider, EmptyState, ErrorState, Icon, ListRow, LoadingRows, Screen } from '@/components';
import { formatRelative } from '@/lib/dates';
import { useTheme } from '@/theme';

import { useMarkNotificationRead, useNotifications } from '../hooks';

const ICON = { TRANSFER: 'swap-horizontal', ACCOUNT: 'wallet-outline', SECURITY: 'shield-outline', KYC: 'id-card-outline', GENERAL: 'information-circle-outline' } as const;

export function NotificationsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const q = useNotifications();
  const markRead = useMarkNotificationRead();

  const open = (n: AppNotification) => {
    if (!n.read) markRead.mutate(n.id);
    if (n.transferId) router.push(`/activity/${n.transferId}`);
    else if (n.accountId) router.push(`/accounts/${n.accountId}`);
    else if (n.kind === 'KYC') router.push('/kyc');
  };

  return (
    <Screen title={t('notifications.title')} back onRefresh={() => void q.refetch()}>
      {q.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : q.isError ? (
        <ErrorState body={t('notifications.loadError')} onRetry={() => void q.refetch()} />
      ) : (q.data ?? []).length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="notifications-outline" title={t('notifications.empty')} />
        </Card>
      ) : (
        <Card padded={false}>
          {(q.data ?? []).map((n, i) => (
            <View key={n.id}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <ListRow
                leading={<Icon name={ICON[n.kind]} color={n.read ? 'muted' : 'primary'} />}
                title={n.title}
                subtitle={
                  <View style={{ gap: 2 }}>
                    <AppText variant="meta" color="muted">
                      {n.body}
                    </AppText>
                    <AppText variant="meta" color={n.read ? 'muted' : 'primary'} weight={n.read ? 'regular' : 'semibold'}>
                      {n.read ? '' : `${t('notifications.unread')} · `}
                      {formatRelative(n.createdAt, t)}
                    </AppText>
                  </View>
                }
                accessibilityLabel={`${n.read ? '' : `${t('notifications.unread')}. `}${n.title}. ${n.body}. ${formatRelative(n.createdAt, t)}`}
                chevron={!!(n.transferId || n.accountId)}
                onPress={() => open(n)}
              />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
