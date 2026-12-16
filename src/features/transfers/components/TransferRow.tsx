import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account, Provider, Transfer } from '@/api/schemas';
import { AppText, ListRow, MoneyText, Monogram, StatusBadge, useMoneyLabel } from '@/components';
import { formatRelative } from '@/lib/dates';

import { presentStatus, statusLabelKey } from '../status';
import { destinationName } from '../names';

/** One line saying what happened, by kind of payment ("Paid Kilele Pharmacy", "From Wanjiru Kamau"). */
export function transferTitle(tr: Transfer, to: string, t: TFunction): string {
  const from = tr.sender?.name ?? tr.sender?.maskedIdentifier ?? '';
  switch (tr.kind) {
    case 'RECEIVED':
      return t('activity.row.received', { name: from });
    case 'REFUND':
      return t('activity.row.refund', { name: from || to });
    case 'MERCHANT_PAYMENT':
      return t('activity.row.paid', { name: to });
    case 'WALLET_TOP_UP':
      return t('activity.row.topUp');
    case 'WALLET_WITHDRAWAL':
      return t('activity.row.withdraw', { name: to });
    default:
      return t('home.transferTo', { name: to });
  }
}

export function TransferRow({
  transfer,
  accounts,
  providers,
  onPress,
  method,
}: {
  transfer: Transfer;
  accounts: Map<string, Account>;
  providers: Map<string, Provider>;
  onPress?: () => void;
  /** How it was paid, e.g. "Welipa Wallet" or "Visa •••• 4242". */
  method?: string;
}) {
  const { t } = useTranslation();
  const moneyLabel = useMoneyLabel();
  const isIn = transfer.direction === 'IN';
  const counterpartyProvider = providers.get(isIn ? (transfer.sender?.providerId ?? '') : transfer.destination.providerId);
  const to = destinationName(transfer, accounts, providers);
  const title = transferTitle(transfer, to, t);
  const when = formatRelative(transfer.createdAt, t);
  // Money in is marked "+" but coloured as arrived only once it is SUCCESSFUL.
  const arrived = presentStatus(transfer.status).moneyArrived;
  return (
    <ListRow
      onPress={onPress}
      leading={<Monogram provider={counterpartyProvider} name={isIn ? (transfer.sender?.name ?? undefined) : to} />}
      title={title}
      accessibilityLabel={`${title}, ${moneyLabel(transfer.amount, transfer.currency)}, ${t(statusLabelKey(transfer.status).label)}, ${when}${method ? `, ${method}` : ''}`}
      subtitle={
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4, marginTop: 2 }}>
          <StatusBadge status={transfer.status} />
          <AppText variant="meta" color="muted">
            {method && !isIn ? `${when} · ${method}` : when}
          </AppText>
        </View>
      }
      trailing={<MoneyText amount={transfer.amount} currency={transfer.currency} signed={isIn} color={isIn && arrived ? 'success' : 'ink'} />}
    />
  );
}
