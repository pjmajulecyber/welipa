import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account, Provider, Transfer } from '@/api/schemas';
import { AppText, ListRow, MoneyText, Monogram, StatusBadge, useMoneyLabel } from '@/components';
import { formatRelative } from '@/lib/dates';

import { statusLabelKey } from '../status';
import { destinationName } from '../names';

export function TransferRow({
  transfer,
  accounts,
  providers,
  onPress,
}: {
  transfer: Transfer;
  accounts: Map<string, Account>;
  providers: Map<string, Provider>;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const moneyLabel = useMoneyLabel();
  const destProvider = providers.get(transfer.destination.providerId);
  const to = destinationName(transfer, accounts, providers);
  const when = formatRelative(transfer.createdAt, t);
  return (
    <ListRow
      onPress={onPress}
      leading={<Monogram provider={destProvider} />}
      title={t('home.transferTo', { name: to })}
      accessibilityLabel={`${t('home.transferTo', { name: to })}, ${moneyLabel(transfer.amount, transfer.currency)}, ${t(statusLabelKey(transfer.status).label)}, ${when}`}
      subtitle={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4, marginTop: 2 }}>
          <StatusBadge status={transfer.status} />
          <AppText variant="meta" color="muted">
            {when}
          </AppText>
        </View>
      }
      trailing={<MoneyText amount={transfer.amount} currency={transfer.currency} />}
    />
  );
}
