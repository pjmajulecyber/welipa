import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { SpendingSummary } from '@/api/schemas';
import { AppText, Card, Divider } from '@/components';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme';

/**
 * This month's successful outgoing payments, as totalled by the backend. One block per currency,
 * never added together. Balances and pending money are not part of it.
 */
export function SpendingSummaryCard({ summary, hidden }: { summary: SpendingSummary; hidden: boolean }) {
  const { t } = useTranslation();
  const { space, colors, radius } = useTheme();
  if (summary.currencies.length === 0) {
    return (
      <Card>
        <AppText color="muted">{t('home.spendingNone')}</AppText>
      </Card>
    );
  }
  return (
    <Card padded={false}>
      {summary.currencies.map((c, i) => (
        <View key={c.currency} style={{ padding: space[4], gap: space[2] }}>
          {i > 0 ? <Divider /> : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: space[2] }}>
            <AppText variant="amount">{formatMoney(c.total, c.currency, { hidden })}</AppText>
            <AppText variant="meta" color="muted">
              {t('home.spendingCount', { count: c.count })}
            </AppText>
          </View>
          {c.byKind.map((k) => {
            const share = Number(c.total) > 0 ? Math.max(0.04, Number(k.total) / Number(c.total)) : 0;
            return (
              <View key={k.kind} style={{ gap: 4 }} accessible accessibilityLabel={`${t(`activity.kind.${k.kind}`)}: ${hidden ? t('balance.hidden') : formatMoney(k.total, c.currency)}`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2] }}>
                  <AppText variant="meta">{t(`activity.kind.${k.kind}`)}</AppText>
                  <AppText variant="meta" weight="semibold" tabular>
                    {formatMoney(k.total, c.currency, { hidden })}
                  </AppText>
                </View>
                {/* Bar width only illustrates the share; it is never used as an amount. */}
                <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.round(share * 100)}%`, height: 6, backgroundColor: colors.primary }} />
                </View>
              </View>
            );
          })}
        </View>
      ))}
      <AppText variant="meta" color="muted" style={{ paddingHorizontal: space[4], paddingBottom: space[3] }}>
        {t('home.spendingNote')}
      </AppText>
    </Card>
  );
}
