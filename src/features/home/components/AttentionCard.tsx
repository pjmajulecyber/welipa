import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Account, Provider, Transfer } from '@/api/schemas';
import { AppText, Button, Card, MoneyText, StatusBadge } from '@/components';
import { formatRelative } from '@/lib/dates';
import { useTheme } from '@/theme';

import { providerName } from '../../accounts/names';
import { destinationName } from '../../transfers/names';
import { presentStatus, statusLabelKey } from '../../transfers/status';

const TONE_BORDER = { pending: 'pending', checking: 'checking', danger: 'danger', success: 'success', neutral: 'line' } as const;

export function AttentionCard({
  transfer,
  accounts,
  providers,
  onOpen,
}: {
  transfer: Transfer;
  accounts: Map<string, Account>;
  providers: Map<string, Provider>;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const p = presentStatus(transfer.status);
  const sourceProvider = providerName(providers.get(transfer.sourceProviderId));
  return (
    <Card style={{ gap: space[3], borderColor: colors[TONE_BORDER[p.tone]], borderLeftWidth: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space[2], flexWrap: 'wrap' }}>
        <StatusBadge status={transfer.status} />
        <AppText variant="meta" color="muted">
          {formatRelative(transfer.createdAt, t)}
        </AppText>
      </View>
      <View>
        <MoneyText amount={transfer.amount} currency={transfer.currency} />
        <AppText color="muted">{t('home.transferTo', { name: destinationName(transfer, accounts, providers) })}</AppText>
      </View>
      <AppText>{t(statusLabelKey(transfer.status).hint, { provider: sourceProvider })}</AppText>
      <Button variant="secondary" label={t('home.viewTransfer')} onPress={onOpen} />
    </Card>
  );
}
