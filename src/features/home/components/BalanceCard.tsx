import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AppText, MoneyText } from '@/components';
import { formatRelative } from '@/lib/dates';
import { useTheme } from '@/theme';

import type { CurrencyTotal } from '../../accounts/totals';
import { RawIcon, type RawIconName } from './RawIcon';

export type BalanceCardState = 'loading' | 'ready' | 'noAccounts' | 'error';

/**
 * The purple balance card. One big total for the main currency (TZS first) and a smaller line
 * for each other currency: currencies are never added together. The coverage line and
 * "Last updated" come from the balances actually included (oldest observation).
 */
export function BalanceCard({
  state,
  totals,
  missingCurrencies,
  hidden,
  onToggleHide,
  onSend,
  onAdd,
  onMore,
}: {
  state: BalanceCardState;
  totals: CurrencyTotal[];
  missingCurrencies: string[];
  hidden: boolean;
  onToggleHide: () => void;
  onSend: () => void;
  /** Absent when the wallet feature is off: the button is not rendered. */
  onAdd?: () => void;
  onMore: () => void;
}) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  const { width } = useWindowDimensions();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const compact = width < 380;
  const [main, ...others] = totals;
  const muted = { fontFamily: fonts.medium, fontSize: 10.5, lineHeight: 14, color: home.onCardMuted };

  return (
    <View
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{
        marginHorizontal: 14.5,
        borderRadius: 14,
        shadowColor: home.cardShadow,
        shadowOpacity: 0.28,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
        backgroundColor: home.cardBottom,
      }}>
      {size.w > 0 ? (
        <Svg width={size.w} height={size.h} style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="cardBase" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={home.cardTop} />
              <Stop offset="0.4" stopColor={home.cardMid} />
              <Stop offset="0.66" stopColor={home.cardBottom} />
              <Stop offset="1" stopColor={home.cardBottom} />
            </LinearGradient>
            <RadialGradient id="sheen" cx="1" cy="0" rx="0.55" ry="0.8" fx="1" fy="0">
              <Stop offset="0" stopColor={home.cardSheen} stopOpacity="0.95" />
              <Stop offset="1" stopColor={home.cardSheen} stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="edge" cx="1" cy="1" rx="0.25" ry="0.7" fx="1" fy="1">
              <Stop offset="0" stopColor={home.cardShadow} stopOpacity="0.9" />
              <Stop offset="1" stopColor={home.cardShadow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0.5" y="0.5" width={size.w - 1} height={size.h - 1} rx="14" fill="url(#cardBase)" />
          <Rect x="0.5" y="0.5" width={size.w - 1} height={size.h - 1} rx="14" fill="url(#sheen)" />
          <Rect x="0.5" y="0.5" width={size.w - 1} height={size.h - 1} rx="14" fill="url(#edge)" />
          <Rect x="0.5" y="0.5" width={size.w - 1} height={size.h - 1} rx="14" fill="none" stroke={home.cardBorder} strokeWidth="1" />
        </Svg>
      ) : null}

      <View style={{ paddingTop: 13, paddingLeft: 16, paddingRight: 6, paddingBottom: 11.5 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <AppText accessibilityRole="header" style={{ flex: 1, fontFamily: fonts.medium, fontSize: 14.5, lineHeight: 18, color: home.onCardMuted }}>
            {t('home.yourBalance')}
          </AppText>
          <Pressable
            onPress={onToggleHide}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('balance.showBalances') : t('balance.hideBalances')}
            accessibilityState={{ selected: hidden }}
            style={({ pressed }) => ({ width: 48, height: 40, marginVertical: -11, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <RawIcon name={hidden ? 'eye-off-outline' : 'eye-outline'} size={22} color={home.onCard} />
          </Pressable>
        </View>

        <View style={{ paddingRight: 10, marginTop: 2, minHeight: 34, justifyContent: 'center' }}>
          {state === 'loading' ? (
            <View accessible accessibilityLabel={t('home.checkingBalances')} style={{ gap: 8, paddingVertical: 4 }}>
              <View style={{ width: '55%', height: 26, borderRadius: 6, backgroundColor: home.pillBg }} />
            </View>
          ) : state === 'ready' && main ? (
            <MoneyText
              amount={main.total}
              currency={main.currency}
              respectHide
              style={{ fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, color: home.onCard }}
              adjustsFontSizeToFit
              numberOfLines={1}
            />
          ) : (
            <AppText style={{ fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, color: home.onCard }}>
              {state === 'noAccounts' ? t('home.noAccountsYet') : t('home.balancesUnavailable')}
            </AppText>
          )}
        </View>

        {state === 'ready' && main ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6.5, marginTop: 7, paddingRight: 10 }}>
            <CoverageDot ok={main.included === main.accounts} />
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', minHeight: 18 }}>
              <AppText style={muted}>
                {main.included === main.accounts
                  ? t('balance.includesAll', { count: main.accounts })
                  : t('balance.includesSome', { included: main.included, total: main.accounts, missing: main.accounts - main.included })}
              </AppText>
              {main.oldestAsOf ? (
                <>
                  <AppText style={muted} accessible={false} importantForAccessibility="no">
                    {' • '}
                  </AppText>
                  <AppText style={muted}>{t('home.lastUpdated', { when: formatRelative(main.oldestAsOf, t) })}</AppText>
                </>
              ) : null}
            </View>
          </View>
        ) : null}

        {state === 'ready'
          ? others.map((g) => (
              <View key={g.currency} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6, marginTop: 6, paddingRight: 10 }}>
                <MoneyText amount={g.total} currency={g.currency} respectHide style={{ fontFamily: fonts.bold, fontSize: 15, lineHeight: 20, color: home.onCard }} />
                <AppText style={muted}>
                  {g.included === g.accounts
                    ? t('home.otherCurrency', { count: g.accounts })
                    : t('balance.includesSome', { included: g.included, total: g.accounts, missing: g.accounts - g.included })}
                </AppText>
              </View>
            ))
          : null}
        {state === 'ready'
          ? missingCurrencies.map((c) => (
              <AppText key={c} style={[muted, { marginTop: 6 }]}>
                {t('home.otherCurrencyMissing', { currency: c })}
              </AppText>
            ))
          : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: compact ? 6 : 9.5, marginTop: 17, paddingRight: 8 }}>
          <Pill icon="paper-plane-outline" label={t('home.sendMoney')} onPress={onSend} compact={compact} />
          {onAdd ? <Pill icon="add-circle-outline" label={t('home.addMoney')} onPress={onAdd} compact={compact} /> : null}
          <Pill icon="ellipsis-horizontal" label={t('home.more')} onPress={onMore} compact={compact} />
        </View>
      </View>
    </View>
  );
}

function CoverageDot({ ok }: { ok: boolean }) {
  const { home } = useTheme();
  return (
    <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: ok ? home.coverageOkBg : home.coverageSomeBg, alignItems: 'center', justifyContent: 'center' }}>
      <RawIcon name={ok ? 'checkmark' : 'alert'} size={13} color={ok ? home.coverageOkInk : home.coverageSomeInk} />
    </View>
  );
}

function Pill({ icon, label, onPress, compact }: { icon: RawIconName; label: string; onPress: () => void; compact: boolean }) {
  const { home, fonts } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 7 : 10,
        minHeight: 36,
        paddingHorizontal: compact ? 10 : 13,
        borderRadius: 999,
        backgroundColor: home.pillBg,
        borderWidth: 1,
        borderColor: home.pillBorder,
        opacity: pressed ? 0.8 : 1,
      })}>
      <RawIcon name={icon} size={17} color={home.onCard} />
      <AppText style={{ fontFamily: fonts.medium, fontSize: 13, lineHeight: 17, color: home.onCard }} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}
