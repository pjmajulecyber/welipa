import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { WalletBalance } from '@/api/schemas';
import { AppText, Card, MoneyText } from '@/components';
import { formatRelative } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { usePrefs } from '@/state/prefs';
import { useTheme } from '@/theme';

/**
 * One wallet currency as the backend reports it. Available and pending are separate figures:
 * pending money is never shown as, or added to, available.
 */
export function WalletBalancePanel({ balance }: { balance: WalletBalance }) {
  const { t } = useTranslation();
  const { space } = useTheme();
  const hidden = usePrefs((s) => s.hideBalances);
  const hasPending = balance.pending !== '0' && !/^0(\.0+)?$/.test(balance.pending);
  return (
    <Card>
      <View
        accessible
        accessibilityLabel={
          hidden
            ? t('balance.hidden')
            : t('wallet.a11yBalance', { currency: balance.currency, available: formatMoney(balance.available, balance.currency), pending: formatMoney(balance.pending, balance.currency) })
        }
        style={{ gap: space[2] }}>
        <AppText variant="meta" color="muted">
          {t('wallet.available')} · {balance.currency}
        </AppText>
        <MoneyText amount={balance.available} currency={balance.currency} respectHide variant="amountLarge" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[3], marginTop: space[1] }}>
          <View style={{ flex: 1 }}>
            <AppText variant="meta" color="muted">
              {t('wallet.pending')}
            </AppText>
            <MoneyText amount={balance.pending} currency={balance.currency} respectHide variant="body" weight="semibold" color={hasPending ? 'pending' : 'ink'} />
          </View>
        </View>
        {hasPending ? (
          <AppText variant="meta" color="muted">
            {t('wallet.pendingHint')}
          </AppText>
        ) : null}
        <AppText variant="meta" color="muted">
          {t('wallet.checked', { when: formatRelative(balance.asOf, t) })}
        </AppText>
      </View>
    </Card>
  );
}
