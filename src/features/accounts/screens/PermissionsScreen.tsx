import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account, Consent, Permission } from '@/api/schemas';
import { AppText, Banner, Button, Card, Divider, ErrorState, LoadingRows, Screen, ToggleRow } from '@/components';
import { formatDate } from '@/lib/dates';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useAccount, useConnectionMethods, useConsent, useProviders, useUpdateConsent } from '../hooks';
import { accountLongName, providerName } from '../names';
import { REQUIRED_PERMISSION } from './ConnectConsentScreen';

const ALL: Permission[] = ['VIEW_ACCOUNT_DETAILS', 'VIEW_BALANCE', 'VIEW_TRANSACTIONS', 'INITIATE_PAYMENTS'];

export function PermissionsScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const account = useAccount(id);
  const consent = useConsent(id);
  const methods = useConnectionMethods(account.data?.providerId ?? null);

  const ready = account.data && consent.data && methods.data;
  return ready ? (
    <PermissionsForm account={account.data} consent={consent.data} offered={methods.data.flatMap((m) => m.permissions)} />
  ) : (
    <Screen title={t('perms.title')} back>
      {account.isError || consent.isError || methods.isError ? (
        <ErrorState
          onRetry={() => {
            void account.refetch();
            void consent.refetch();
            void methods.refetch();
          }}
        />
      ) : (
        <Card padded={false}>
          <LoadingRows rows={4} />
        </Card>
      )}
    </Screen>
  );
}

function PermissionsForm({ account, consent, offered }: { account: Account; consent: Consent; offered: Permission[] }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const providers = useProviders();
  const provider = providers.byId.get(account.providerId);
  const name = providerName(provider, account.providerId);
  const update = useUpdateConsent();
  const [selected, setSelected] = useState<Permission[]>(consent.permissions);
  const [saved, setSaved] = useState(false);

  const changed = ALL.some((p) => selected.includes(p) !== consent.permissions.includes(p));
  const toggle = (p: Permission, on: boolean) => {
    setSaved(false);
    setSelected((s) => (on ? Array.from(new Set([...s, p])) : s.filter((x) => x !== p)));
  };
  const save = () =>
    update.mutate(
      { id: account.id, permissions: selected },
      {
        onSuccess: (c) => {
          setSelected(c.permissions);
          setSaved(true);
        },
      },
    );

  return (
    <Screen title={t('perms.title')} back footer={<Button label={t('perms.save')} disabled={!changed || update.isPending} loading={update.isPending} onPress={save} />}>
      <AppText>{t('perms.body', { name: accountLongName(account, provider), provider: name })}</AppText>
      <Card padded={false}>
        {ALL.map((p, i) => {
          const isOffered = offered.includes(p) || p === REQUIRED_PERMISSION;
          const on = p === REQUIRED_PERMISSION || selected.includes(p);
          return (
            <View key={p}>
              {i > 0 ? <Divider inset={space[4]} /> : null}
              <ToggleRow
                label={t(`connect.perm.${p}`, { provider: name })}
                value={on && isOffered}
                disabled={p === REQUIRED_PERMISSION || !isOffered}
                badge={p === REQUIRED_PERMISSION ? t('connect.required') : undefined}
                description={
                  !isOffered ? t('perms.notOffered', { provider: name }) : p === 'INITIATE_PAYMENTS' && !on ? t('perms.sendWarning') : undefined
                }
                onChange={(v) => toggle(p, v)}
              />
            </View>
          );
        })}
      </Card>
      <View style={{ gap: space[1] }}>
        <AppText variant="meta" color="muted">
          {t('perms.granted', { date: formatDate(new Date(consent.grantedAt), t) })}
        </AppText>
        {consent.expiresAt ? (
          <AppText variant="meta" color="muted">
            {t('perms.expires', { date: formatDate(new Date(consent.expiresAt), t) })}
          </AppText>
        ) : null}
      </View>
      {saved ? <Banner tone="success" body={t('perms.saved')} /> : null}
      {update.isError ? <Banner tone="danger" body={errorMessage(update.error, t)} /> : null}
    </Screen>
  );
}
