import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Card, Divider, MoneyText, Skeleton } from '@/components';
import { formatRelative } from '@/lib/dates';
import { useTheme } from '@/theme';

import type { CurrencyTotal } from '../../accounts/totals';

/**
 * One block per currency. Currencies are never combined. Each block says how many
 * accounts it covers and when the oldest included balance was checked.
 */
export function BalanceSummary({ totals, loading, missingCurrencies }: { totals: CurrencyTotal[]; loading: boolean; missingCurrencies: string[] }) {
  const { t } = useTranslation();
  const { space } = useTheme();

  if (loading && totals.length === 0) {
    return (
      <Card style={{ gap: space[2] }}>
        <AppText variant="meta" color="muted">
          {t('home.balances')}
        </AppText>
        <Skeleton width="60%" height={32} />
        <Skeleton width="40%" height={14} />
      </Card>
    );
  }

  return (
    <Card padded={false}>
      <View style={{ paddingHorizontal: space[4], paddingTop: space[4] }}>
        <AppText variant="meta" color="muted" accessibilityRole="header">
          {t('home.balances')}
        </AppText>
      </View>
      {totals.map((g, i) => {
        const missing = g.accounts - g.included;
        return (
          <View key={g.currency}>
            {i > 0 ? <Divider inset={space[4]} /> : null}
            <View style={{ padding: space[4], paddingTop: i === 0 ? space[2] : space[4], gap: space[1] }}>
              <MoneyText amount={g.total} currency={g.currency} variant="amountLarge" respectHide />
              <AppText variant="meta" color="muted">
                {missing === 0
                  ? t('balance.includesAll', { count: g.accounts })
                  : t('balance.includesSome', { included: g.included, total: g.accounts, missing })}
              </AppText>
              {g.oldestAsOf ? (
                <AppText variant="meta" color="muted">
                  {g.included > 1 ? t('balance.oldestCheck', { when: formatRelative(g.oldestAsOf, t) }) : t('balance.checked', { when: formatRelative(g.oldestAsOf, t) })}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
      {missingCurrencies.map((c) => (
        <View key={c}>
          <Divider inset={space[4]} />
          <View style={{ padding: space[4], gap: space[1] }}>
            <AppText variant="subheading" color="muted">
              {c}
            </AppText>
            <AppText variant="meta" color="muted">
              {t('balance.unavailable')}
            </AppText>
          </View>
        </View>
      ))}
    </Card>
  );
}
