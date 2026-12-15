import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { NotificationSettings } from '@/api/schemas';
import { Banner, Card, Divider, ErrorState, LoadingRows, Screen, ToggleRow } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useNotificationSettings, useUpdateNotificationSettings } from '../hooks';

const KEYS: (keyof NotificationSettings)[] = ['transferUpdates', 'securityAlerts', 'balanceReminders', 'productNews', 'sms'];

export function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const q = useNotificationSettings();
  const update = useUpdateNotificationSettings();

  return (
    <Screen title={t('notifications.settings')} back>
      {!q.data ? (
        q.isError ? (
          <ErrorState onRetry={() => void q.refetch()} />
        ) : (
          <LoadingRows rows={4} />
        )
      ) : (
        <Card padded={false}>
          {KEYS.map((k, i) => (
            <View key={k}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <ToggleRow
                label={t(`notifications.s.${k}`)}
                description={t(`notifications.s.${k}Hint`)}
                value={q.data[k]}
                disabled={k === 'securityAlerts' || update.isPending}
                onChange={(v) => update.mutate({ [k]: v })}
              />
            </View>
          ))}
        </Card>
      )}
      {update.isError ? <Banner tone="danger" body={errorMessage(update.error, t)} /> : null}
    </Screen>
  );
}
