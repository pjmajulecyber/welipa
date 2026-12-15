import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import type { Device } from '@/api/schemas';
import { AppText, Banner, Button, Card, ConfirmDialog, Divider, ErrorState, Icon, ListRow, LoadingRows, Screen, SectionHeader, ToggleRow } from '@/components';
import { authenticateBiometric, biometricsAvailable } from '@/lib/biometrics';
import { formatRelative } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

import { useDevices, useRemoveDevice } from '../hooks';

export function SecurityScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const enabled = usePrefs((s) => s.biometricsEnabled);
  const setEnabled = usePrefs((s) => s.setBiometricsEnabled);
  const [available, setAvailable] = useState<boolean | null>(null);
  const devices = useDevices();
  const remove = useRemoveDevice();
  const [toRemove, setToRemove] = useState<Device | null>(null);

  useEffect(() => {
    let alive = true;
    void biometricsAvailable().then((v) => {
      if (alive) setAvailable(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggleBiometrics = async (v: boolean) => {
    if (!v) return setEnabled(false);
    // Confirm the person holding the phone can use biometrics before turning it on.
    if (await authenticateBiometric(t('passcode.biometricPrompt'), t('common.cancel'))) setEnabled(true);
  };

  return (
    <Screen title={t('security.title')} back onRefresh={() => void devices.refetch()}>
      <Card padded={false}>
        <ToggleRow
          label={t('security.biometrics')}
          description={available === false ? (Platform.OS === 'web' ? t('security.biometricsWeb') : t('security.biometricsUnavailable')) : t('security.biometricsHint')}
          value={enabled && available !== false}
          disabled={!available}
          onChange={(v) => void toggleBiometrics(v)}
        />
        <Divider inset={space[4]} />
        <ListRow title={t('security.changePasscode')} chevron onPress={() => router.push('/profile/passcode')} />
      </Card>
      <AppText variant="meta" color="muted">
        {t('security.autoLock')}
      </AppText>

      <View>
        <SectionHeader title={t('security.devices')} />
        <Card padded={false}>
          {devices.isPending ? (
            <LoadingRows rows={2} />
          ) : devices.isError ? (
            <ErrorState body={t('security.devicesError')} onRetry={() => void devices.refetch()} />
          ) : (
            (devices.data ?? []).map((d, i) => (
              <View key={d.id}>
                {i > 0 ? <Divider inset={space[4]} /> : null}
                <ListRow
                  leading={<Icon name={d.platform === 'web' ? 'desktop-outline' : 'phone-portrait-outline'} color="muted" />}
                  title={d.name}
                  subtitle={
                    <View style={{ gap: space[2], alignItems: 'flex-start' }}>
                      <AppText variant="meta" color="muted">
                        {d.current && d.name !== t('security.thisDevice') ? `${t('security.thisDevice')} · ` : ''}
                        {t('security.lastActive', { when: formatRelative(d.lastActiveAt, t) })}
                      </AppText>
                      {d.current ? null : <Button variant="secondary" compact block={false} label={t('security.removeDevice')} onPress={() => setToRemove(d)} />}
                    </View>
                  }
                />
              </View>
            ))
          )}
        </Card>
      </View>
      {remove.isError ? <Banner tone="danger" body={errorMessage(remove.error, t)} /> : null}

      <ConfirmDialog
        visible={!!toRemove}
        title={t('security.removeTitle', { name: toRemove?.name ?? '' })}
        body={t('security.removeBody')}
        confirmLabel={t('security.removeConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={remove.isPending}
        onConfirm={() => toRemove && remove.mutate(toRemove.id, { onSettled: () => setToRemove(null) })}
        onCancel={() => setToRemove(null)}
      />
    </Screen>
  );
}
