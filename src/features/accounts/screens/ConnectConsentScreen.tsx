import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Permission } from '@/api/schemas';
import { AppText, Banner, Button, Card, Checkbox, Divider, ErrorState, Icon, Screen, ToggleRow } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { useTheme } from '@/theme';

import { useConnectDraft, useVerifications } from '../connectDraft';
import { useConnectAccount, useConnectionMethods, useProviders } from '../hooks';
import { providerName } from '../names';

export const REQUIRED_PERMISSION: Permission = 'VIEW_ACCOUNT_DETAILS';

export function ConnectConsentScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const router = useRouter();
  const draft = useConnectDraft();
  const putVerification = useVerifications((s) => s.put);
  const providers = useProviders();
  const methods = useConnectionMethods(draft.providerId);
  const method = methods.data?.find((m) => m.id === draft.connectionMethodId);
  const provider = draft.providerId ? providers.byId.get(draft.providerId) : undefined;
  const name = providerName(provider, draft.providerId ?? '');
  const connect = useConnectAccount();
  const [agreed, setAgreed] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);

  if (!draft.providerId || !draft.connectionMethodId) {
    return (
      <Screen title={t('connect.consentTitle')} back>
        <ErrorState onRetry={() => router.replace('/accounts/connect')} />
      </Screen>
    );
  }

  const toggle = (p: Permission, on: boolean) => draft.setPermissions(on ? Array.from(new Set([...draft.permissions, p])) : draft.permissions.filter((x) => x !== p));

  const onConnect = async () => {
    setTriedSubmit(true);
    if (!agreed || connect.isPending || !draft.providerId || !draft.connectionMethodId) return;
    try {
      const res = await connect.mutateAsync({
        providerId: draft.providerId,
        connectionMethodId: draft.connectionMethodId,
        fields: draft.fields,
        permissions: Array.from(new Set<Permission>([REQUIRED_PERMISSION, ...draft.permissions])),
        consentAccepted: true,
      });
      putVerification(res.account.id, res.verification);
      draft.reset();
      router.push({ pathname: '/accounts/[id]/verify', params: { id: res.account.id, from: 'connect' } });
    } catch {
      // shown below from connect.error
    }
  };

  return (
    <Screen
      title={t('connect.consentTitle')}
      back
      footer={<Button label={t('connect.connectButton', { provider: name })} loading={connect.isPending} disabled={connect.isPending} onPress={() => void onConnect()} />}>
      <AppText variant="meta" color="muted">
        {t('connect.step', { n: 3 })}
      </AppText>
      <AppText>{t('connect.consentBody', { provider: name })}</AppText>
      <Card padded={false}>
        {(method?.permissions ?? draft.permissions).map((p, i) => (
          <View key={p}>
            {i > 0 ? <Divider inset={space[4]} /> : null}
            <ToggleRow
              label={t(`connect.perm.${p}`, { provider: name })}
              value={p === REQUIRED_PERMISSION || draft.permissions.includes(p)}
              disabled={p === REQUIRED_PERMISSION}
              badge={p === REQUIRED_PERMISSION ? t('connect.required') : undefined}
              description={p === 'INITIATE_PAYMENTS' && !draft.permissions.includes(p) ? t('perms.sendWarning') : undefined}
              onChange={(v) => toggle(p, v)}
            />
          </View>
        ))}
      </Card>
      <View style={{ gap: space[2] }}>
        <AppText weight="semibold">{t('connect.never')}</AppText>
        {(['never1', 'never2', 'never3'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
            <Icon name="close-circle-outline" size={20} color="muted" />
            <AppText style={{ flex: 1 }}>{t(`connect.${k}`, { provider: name })}</AppText>
          </View>
        ))}
      </View>
      {method ? (
        <AppText variant="meta" color="muted">
          {t('connect.validity', { days: method.consentValidityDays })}
        </AppText>
      ) : null}
      <Checkbox label={t('connect.agree')} checked={agreed} onChange={setAgreed} error={triedSubmit && !agreed ? t('connect.agreeRequired') : null} />
      {connect.isError ? <Banner tone="danger" body={errorMessage(connect.error, t)} /> : null}
    </Screen>
  );
}
