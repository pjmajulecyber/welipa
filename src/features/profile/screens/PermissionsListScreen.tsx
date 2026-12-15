import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, Divider, EmptyState, ErrorState, ListRow, LoadingRows, Monogram, Screen } from '@/components';
import { formatDate } from '@/lib/dates';
import { useTheme } from '@/theme';

import { useAccounts, useProviders } from '../../accounts/hooks';
import { accountLongName, accountName } from '../../accounts/names';

export function PermissionsListScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const accounts = useAccounts();
  const providers = useProviders();
  return (
    <Screen title={t('perms.title')} back>
      <AppText color="muted">{t('perms.pickAccount')}</AppText>
      <Card padded={false}>
        {accounts.isPending ? (
          <LoadingRows rows={3} />
        ) : accounts.isError ? (
          <ErrorState onRetry={() => void accounts.refetch()} />
        ) : (accounts.data ?? []).length === 0 ? (
          <EmptyState icon="wallet-outline" title={t('accounts.emptyTitle')} />
        ) : (
          (accounts.data ?? []).map((a, i) => {
            const p = providers.byId.get(a.providerId);
            return (
              <View key={a.id}>
                {i > 0 ? <Divider inset={space[4]} /> : null}
                <ListRow
                  leading={<Monogram provider={p} />}
                  title={accountName(a, p)}
                  subtitle={[accountLongName(a, p), a.consentExpiresAt ? t('perms.expires', { date: formatDate(new Date(a.consentExpiresAt), t) }) : null].filter(Boolean).join('\n')}
                  chevron
                  onPress={() => router.push(`/accounts/${a.id}/permissions`)}
                />
              </View>
            );
          })
        )}
      </Card>
    </Screen>
  );
}
