import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Provider, ProviderCapabilities } from '@/api/schemas';
import { AccessBadge, AppText, ListRow, Monogram } from '@/components';

import type { BalanceState } from '../hooks';
import { accountName, providerName } from '../names';
import { BalanceAmount, BalanceNote, useBalanceView } from './BalanceLine';

export function AccountRow({
  state,
  provider,
  providerCaps,
  onPress,
  chevron,
}: {
  state: BalanceState;
  provider?: Provider;
  providerCaps?: ProviderCapabilities;
  onPress?: () => void;
  chevron?: boolean;
}) {
  const { t } = useTranslation();
  const { account } = state;
  const view = useBalanceView(state, provider, providerCaps);
  const name = accountName(account, provider);
  const idLine = account.alias ? `${providerName(provider)} ${account.maskedIdentifier}` : account.maskedIdentifier;
  return (
    <ListRow
      onPress={onPress}
      chevron={chevron}
      leading={<Monogram provider={provider} />}
      title={name}
      accessibilityLabel={[
        name,
        account.alias ? provider?.name : null,
        t('accounts.endingIn', { digits: account.maskedIdentifier.replace(/[^\d]/g, '') }),
        t(`access.${account.accessLevel}`),
        account.isDefault ? t('home.defaultAccount') : null,
      ]
        .filter(Boolean)
        .join(', ')}
      trailing={<BalanceAmount view={view} />}
      subtitle={
        <View style={{ gap: 2 }}>
          <AppText variant="meta" color="muted">
            {idLine}
            {account.isDefault ? ` · ${t('home.defaultAccount')}` : ''}
          </AppText>
          <AccessBadge level={account.accessLevel} />
          <BalanceNote view={view} />
        </View>
      }
    />
  );
}
