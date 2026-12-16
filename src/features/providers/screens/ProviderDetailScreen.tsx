import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, Divider, EmptyState, ListRow, Monogram, Screen } from '@/components';
import { noBreak } from '@/lib/text';
import { useTheme } from '@/theme';

import { useConnectDraft } from '../../accounts/connectDraft';
import { useAccounts, useProviderCapabilities, useProviders } from '../../accounts/hooks';
import { DetailRow } from '../../transfers/components/DetailRow';
import { StatusPill } from '../components/StatusPill';
import { useDirectory } from '../hooks';
import { canConnect } from '../status';

/**
 * One institution: who it is, where it was verified, and what Welipa can do with it today. Capabilities
 * come from the backend only; a directory listing never makes a provider "connected".
 */
export function ProviderDetailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const dir = useDirectory();
  const providers = useProviders();
  const accounts = useAccounts();
  const entry = dir.entries.find((p) => p.id === id);
  const backend = id ? providers.byId.get(id) : undefined;
  const caps = useProviderCapabilities(backend ? [backend.id] : []).get(id ?? '');

  if (!entry) {
    return (
      <Screen title={t('providerDetail.title')} back>
        <Card padded={false}>
          <EmptyState icon="business-outline" title={t('providerDetail.notFound')} />
        </Card>
      </Screen>
    );
  }
  const status = dir.statusOf(entry);
  const mine = (accounts.data ?? []).filter((a) => a.providerId === entry.id);
  const isBank = entry.category !== 'MOBILE_MONEY';
  const connect = () => {
    useConnectDraft.getState().setProvider(entry.id);
    router.push('/accounts/connect/details');
  };

  return (
    <Screen title={noBreak(entry.displayName)} back footer={canConnect(status) ? <Button label={t('providerDetail.connect')} onPress={connect} /> : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
        <Monogram provider={{ id: entry.id, shortName: entry.displayName, kind: isBank ? 'BANK' : 'MOBILE_MONEY' }} size={56} fallback="icon" />
        <View style={{ flex: 1, gap: space[1] }}>
          <AppText variant="heading">{noBreak(entry.displayName)}</AppText>
          <StatusPill status={status} />
        </View>
      </View>
      {status === 'COMING_SOON' ? <Banner tone="neutral" body={t('directory.comingSoonReason')} /> : null}
      {status === 'TEMPORARILY_UNAVAILABLE' ? <Banner tone="pending" body={t('connect.providerDown')} /> : null}

      <Card padded={false}>
        <DetailRow label={t('providerDetail.officialName')} value={entry.officialName} />
        <Divider inset={space[4]} />
        <DetailRow label={t('providerDetail.type')} value={t(`directory.categoryOne.${entry.category}`)} />
        <Divider inset={space[4]} />
        <DetailRow label={t('directory.countryLabel')} value={t(`directory.country.${entry.country}`)} />
        <Divider inset={space[4]} />
        <DetailRow label={t('providerDetail.yourAccounts')} value={mine.length > 0 ? t('profile.linkedCount', { count: mine.length }) : t('providerDetail.notConnected')} />
        <Divider inset={space[4]} />
        <DetailRow
          label={t('providerDetail.verified')}
          value={entry.verification.status === 'AWAITING_CONFIRMATION' ? t('providerDetail.notConfirmed') : t(`providerDetail.verification.${entry.verification.status}`)}
          sub={entry.verification.source}
        />
      </Card>

      <View style={{ gap: space[2] }}>
        <AppText variant="subheading" accessibilityRole="header">
          {t('providerDetail.canDo')}
        </AppText>
        {caps && caps.capabilities.length > 0 ? (
          <Card padded={false}>
            {caps.capabilities.map((c, i) => (
              <View key={c}>
                {i > 0 ? <Divider inset={space[4]} /> : null}
                <ListRow title={t(`accounts.cap.${c}`)} />
              </View>
            ))}
          </Card>
        ) : (
          <AppText color="muted">{t('providerDetail.noCaps')}</AppText>
        )}
      </View>

      {isBank ? <Banner tone="neutral" icon="lock-closed-outline" body={t('providerDetail.bankSafety')} /> : <Banner tone="neutral" icon="lock-closed-outline" body={t('providerDetail.mmSafety')} />}
      {entry.website ? <Button label={t('providerDetail.website')} variant="ghost" icon="open-outline" onPress={() => void Linking.openURL(entry.website as string)} /> : null}
    </Screen>
  );
}
