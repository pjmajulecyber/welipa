import { useTranslation } from 'react-i18next';
import { Pressable, View, useWindowDimensions } from 'react-native';

import type { Provider, ProviderCapabilities } from '@/api/schemas';
import { AppText, Skeleton, useMoneyLabel } from '@/components';
import { formatMoney } from '@/lib/money';
import { usePrefs } from '@/state/prefs';
import { useTheme, type HomePalette } from '@/theme';

import { useBalanceView } from '../../accounts/components/BalanceLine';
import type { BalanceState } from '../../accounts/hooks';
import { accountName, providerName } from '../../accounts/names';
import { ProviderTile } from './ProviderTile';
import { RawIcon } from './RawIcon';

type Tint = 'lavender' | 'pink' | 'blue';
const TINT: Record<string, Tint> = { 'mpesa-tz': 'lavender', 'airtel-tz': 'pink', 'crdb-tz': 'blue', 'nmb-tz': 'blue' };

export function tintColours(home: HomePalette, tint: Tint | 'wallet') {
  switch (tint) {
    case 'pink':
      return { bg: home.accountTintPink, border: home.accountBorderPink };
    case 'blue':
      return { bg: home.accountTintBlue, border: home.accountBorderBlue };
    case 'wallet':
      return { bg: home.accountTintWallet, border: home.accountBorderWallet };
    default:
      return { bg: home.accountTintLavender, border: home.accountBorderLavender };
  }
}

/**
 * One connected account. The access level (Connected / Verified / Can send) is always shown as
 * text in the pill. The balance is an observation: an amount (TZS above the number), a
 * skeleton while checking, or a one-line reason. Never a 0 or a blank.
 */
export function AccountCard({
  state,
  provider,
  providerCaps,
  onPress,
}: {
  state: BalanceState;
  provider?: Provider;
  providerCaps?: ProviderCapabilities;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  const { fontScale } = useWindowDimensions();
  const hidden = usePrefs((s) => s.hideBalances);
  const moneyLabel = useMoneyLabel();
  const { account } = state;
  const view = useBalanceView(state, provider, providerCaps);
  const name = accountName(account, provider);
  const idLine = account.alias ? `${providerName(provider)} ${account.maskedIdentifier}` : account.maskedIdentifier;
  const colours = tintColours(home, TINT[account.providerId] ?? 'lavender');
  // With large text the amount moves under the name so nothing overlaps or clips.
  const stacked = fontScale >= 1.3;

  const amount =
    view.kind === 'amount' ? (
      <AmountStack currency={view.currency} amount={view.amount} hidden={hidden} stale={view.stale} label={hidden ? t('balance.hidden') : moneyLabel(view.amount, view.currency)} align={stacked ? 'left' : 'right'} />
    ) : view.kind === 'loading' ? (
      <View accessible accessibilityLabel={t('balance.checking')}>
        <Skeleton width={70} height={18} />
      </View>
    ) : null;

  const a11y = [
    name,
    account.alias ? provider?.name : null,
    t('accounts.endingIn', { digits: account.maskedIdentifier.replace(/[^\d]/g, '') }),
    t(`access.${account.accessLevel}`),
    view.kind === 'amount' ? (hidden ? t('balance.hidden') : moneyLabel(view.amount, view.currency)) : null,
    view.kind === 'amount' || view.kind === 'reason' ? view.note : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={t('home.accountA11y', { name })}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 59,
        paddingLeft: 19.5,
        paddingRight: 13,
        paddingVertical: 11,
        gap: 16.5,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colours.border,
        backgroundColor: colours.bg,
        opacity: pressed ? 0.85 : 1,
      })}>
      <ProviderTile provider={provider} />
      <View style={{ flex: 1, minWidth: 0, gap: 2.5 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: stacked ? 'wrap' : 'nowrap', gap: 6 }}>
          <AppText numberOfLines={1} style={{ flexShrink: 1, flexGrow: 1, fontFamily: fonts.bold, fontSize: 12.5, lineHeight: 16, color: home.name }}>
            {name}
          </AppText>
          <View style={{ borderRadius: 999, backgroundColor: home.connectedBg, paddingHorizontal: 9, paddingVertical: 2 }}>
            <AppText numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: 11, lineHeight: 14.5, color: home.connectedInk }}>
              {t(`access.${account.accessLevel}`)}
            </AppText>
          </View>
        </View>
        <AppText numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: home.meta }}>
          {idLine}
        </AppText>
        {view.kind === 'reason' || (view.kind === 'amount' && view.stale) ? (
          <AppText style={{ fontFamily: fonts.regular, fontSize: 11, lineHeight: 14, color: home.meta }}>{view.note}</AppText>
        ) : null}
        {stacked ? amount : null}
      </View>
      {stacked ? null : amount}
      <RawIcon name="chevron-forward" size={17} color={home.chevron} />
    </Pressable>
  );
}

/**
 * "TZS" above the amount, as one text element so it is read (and found) as "TZS 220,000".
 * Formatting still goes through formatMoney.
 */
export function AmountStack({ currency, amount, hidden, stale, label, align }: { currency: string; amount: string; hidden: boolean; stale?: boolean; label: string; align: 'left' | 'right' }) {
  const { home, fonts } = useTheme();
  const body = formatMoney(amount, currency, { hidden, bare: true });
  return (
    <AppText accessibilityLabel={label} style={{ textAlign: align, lineHeight: 18, color: stale ? home.meta : home.amount }}>
      <AppText style={{ fontFamily: fonts.medium, fontSize: 12, lineHeight: 15, color: stale ? home.meta : home.currencyLabel }}>{currency}</AppText>
      {'\n'}
      <AppText style={{ fontFamily: fonts.bold, fontSize: 15, lineHeight: 19, fontVariant: ['tabular-nums'], color: stale ? home.meta : home.amount }}>{body}</AppText>
    </AppText>
  );
}
