import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useApi } from '@/api/ApiProvider';
import { AppText, BrandMark, Button, Card, Chip, ConfirmDialog, Divider, ErrorState, ListRow, LoadingRows, Screen, SectionHeader, ToggleRow } from '@/components';
import { DEV_TOOLS_ENABLED } from '@/dev/flags';
import { maskPhone } from '@/lib/mask';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

import { useAccounts, useProviders } from '../../accounts/hooks';
import { providerName } from '../../accounts/names';
import { useSession } from '../../auth/session';
import { useCards } from '../../cards/hooks';
import { useWallet } from '../../wallet/hooks';
import { useMe, useNotifications } from '../hooks';

export function ProfileScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const api = useApi();
  const me = useMe();
  const notifications = useNotifications();
  const signOut = useSession((s) => s.signOut);
  const prefs = usePrefs();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const unread = (notifications.data ?? []).filter((n) => !n.read).length;
  const accounts = useAccounts();
  const providers = useProviders();
  const cards = useCards();
  const wallet = useWallet();
  // Providers the customer actually has accounts with. Being listed in the directory is not "connected".
  const connectedProviders = Array.from(new Set((accounts.data ?? []).map((a) => a.providerId))).map((id) => providerName(providers.byId.get(id), id));

  const logout = async () => {
    setLeaving(true);
    try {
      await api.logout();
    } catch {
      // Signing out on this phone must work even offline.
    }
    await signOut('loggedOut');
  };

  const name = [me.data?.firstName, me.data?.lastName].filter(Boolean).join(' ');
  const row = (props: Parameters<typeof ListRow>[0], first = false) => (
    <View key={props.title}>
      {first ? null : <Divider inset={space[4]} />}
      <ListRow chevron {...props} />
    </View>
  );

  return (
    <Screen title={t('profile.title')} onRefresh={() => void me.refetch()}>
      {me.isPending ? (
        <LoadingRows rows={2} />
      ) : me.isError ? (
        <ErrorState onRetry={() => void me.refetch()} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
          <BrandMark size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="heading">{name || t('profile.name')}</AppText>
            <AppText color="muted">{me.data ? maskPhone(me.data.phone) : ''}</AppText>
          </View>
        </View>
      )}

      <View>
        <SectionHeader title={t('profile.details')} />
        <Card padded={false}>
          {row({ title: t('profile.edit'), subtitle: t('profile.emailLine', { email: me.data?.email ?? t('profile.noEmail') }), onPress: () => router.push('/profile/details') }, true)}
          {row({ title: t('profile.verification'), subtitle: me.data ? t(`kyc.status.${me.data.kycStatus}`) : undefined, onPress: () => router.push('/kyc') })}
        </Card>
      </View>

      <View>
        <SectionHeader title={t('profile.money')} />
        <Card padded={false}>
          {row(
            {
              title: t('profile.linkedAccounts'),
              subtitle: accounts.data ? t('profile.linkedCount', { count: accounts.data.length }) : undefined,
              onPress: () => router.push('/accounts'),
            },
            true,
          )}
          {row({
            title: t('profile.connectedProviders'),
            subtitle: connectedProviders.length > 0 ? connectedProviders.join(', ') : t('profile.noProviders'),
            onPress: () => router.push('/accounts/connect'),
          })}
          {wallet.data ? row({ title: t('wallet.title'), subtitle: `${t(`wallet.tier.${wallet.data.tier}`)} · ${t(`wallet.status.${wallet.data.status}`)}`, onPress: () => router.push('/wallet') }) : null}
          {row({ title: t('cards.title'), subtitle: cards.data ? t('profile.cardCount', { count: cards.data.length }) : undefined, onPress: () => router.push('/cards') })}
          {row({ title: t('recipients.title'), onPress: () => router.push('/transfer/recipients') })}
          {wallet.data ? row({ title: t('profile.limits'), subtitle: t('wallet.limitsSub'), onPress: () => router.push('/profile/limits') }) : null}
        </Card>
      </View>

      <View>
        <SectionHeader title={t('profile.notifications')} />
        <Card padded={false}>
          {row(
            {
              title: t('notifications.title'),
              subtitle: unread > 0 ? `${unread} · ${t('notifications.unread')}` : undefined,
              accessibilityLabel: unread > 0 ? `${t('notifications.title')}, ${unread} ${t('notifications.unread')}` : t('notifications.title'),
              onPress: () => router.push('/profile/notifications'),
            },
            true,
          )}
          {row({ title: t('profile.notificationSettings'), onPress: () => router.push('/profile/notification-settings') })}
        </Card>
      </View>

      <View>
        <SectionHeader title={t('profile.security')} />
        <Card padded={false}>
          {row({ title: t('profile.security'), subtitle: t('security.autoLock'), onPress: () => router.push('/profile/security') }, true)}
          {row({ title: t('profile.passcode'), subtitle: t('profile.passcodeHint'), onPress: () => router.push('/profile/passcode') })}
          {row({ title: t('profile.devices'), subtitle: t('profile.devicesHint'), onPress: () => router.push('/profile/security') })}
          {row({ title: t('profile.permissions'), subtitle: t('profile.permissionsHint'), onPress: () => router.push('/profile/permissions') })}
          {row({ title: t('profile.privacy'), subtitle: t('profile.privacyHint'), onPress: () => router.push('/profile/privacy') })}
        </Card>
      </View>

      <View>
        <SectionHeader title={t('profile.display')} />
        <Card padded={false}>
          {row({ title: t('profile.language'), subtitle: t(`language.${prefs.language ?? 'en'}`), onPress: () => router.push('/profile/language') }, true)}
          <Divider inset={space[4]} />
          <ToggleRow label={t('profile.hideBalances')} description={t('profile.hideBalancesHint')} value={prefs.hideBalances} onChange={() => prefs.toggleHideBalances()} />
        </Card>
        <View style={{ gap: space[2], marginTop: space[3] }}>
          <AppText weight="semibold">{t('profile.theme.label')}</AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {(['system', 'light', 'dark'] as const).map((m) => (
              <Chip key={m} label={t(`profile.theme.${m}`)} selected={prefs.themeMode === m} onPress={() => prefs.setThemeMode(m)} />
            ))}
          </View>
        </View>
      </View>

      <Card padded={false}>
        {row({ title: t('profile.help'), onPress: () => router.push('/profile/help') }, true)}
        {DEV_TOOLS_ENABLED ? row({ title: t('profile.developer'), onPress: () => router.push('/dev') }) : null}
      </Card>

      <Button variant="secondary" icon="log-out-outline" label={t('profile.logout')} onPress={() => setConfirmLogout(true)} />
      <AppText variant="meta" color="muted" align="center">
        {t('profile.version', { version: Constants.expoConfig?.version ?? '' })}
      </AppText>

      <ConfirmDialog
        visible={confirmLogout}
        title={t('profile.logoutTitle')}
        body={t('profile.logoutBody')}
        confirmLabel={t('profile.logoutConfirm')}
        cancelLabel={t('common.cancel')}
        loading={leaving}
        onConfirm={() => void logout()}
        onCancel={() => setConfirmLogout(false)}
      />
    </Screen>
  );
}
