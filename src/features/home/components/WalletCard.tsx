import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { Wallet } from '@/api/schemas';
import { AppText } from '@/components';
import { formatRelative } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { useTheme } from '@/theme';

import { tintColours } from './AccountCard';
import { RawIcon } from './RawIcon';

const isZero = (v: string) => /^0(\.0+)?$/.test(v);

/**
 * The Welipa Wallet, as the backend reports it. Available and pending stay separate; pending money is
 * never shown as available. Rendered only when the backend offers a wallet.
 */
export function WalletCard({ wallet, state, hidden, onPress }: { wallet: Wallet | null | undefined; state: 'loading' | 'error' | 'ready'; hidden: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  const colours = tintColours(home, 'wallet');
  const b = wallet?.balances[0];
  const more = (wallet?.balances.length ?? 0) - 1;
  const fmt = (v: string, c: string) => formatMoney(v, c, { hidden });
  const sub =
    state === 'loading'
      ? t('home.checkingBalances')
      : state === 'error' || !b
        ? t('home.walletError')
        : wallet && wallet.status !== 'ACTIVE'
          ? t(`wallet.status.${wallet.status}`)
          : !isZero(b.pending)
            ? t('home.walletPending', { amount: fmt(b.pending, b.currency) })
            : t('home.lastUpdated', { when: formatRelative(b.asOf, t) });
  const amount = state === 'ready' && b ? fmt(b.available, b.currency) : null;
  const a11y = [t('home.walletName'), amount ? `${t('wallet.available')} ${hidden ? t('balance.hidden') : amount}` : null, sub, more > 0 ? t('home.walletMore', { count: more }) : null].filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 59.5,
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
      <View style={{ width: 35, height: 35, alignItems: 'center', justifyContent: 'center' }}>
        <RawIcon name="wallet" size={33} color={home.walletIcon} />
        <View style={{ position: 'absolute', right: -1, bottom: 3, width: 15, height: 15, borderRadius: 4, backgroundColor: home.walletIcon, alignItems: 'center', justifyContent: 'center' }}>
          <RawIcon name="add" size={13} color={home.onCard} />
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2.5 }}>
        <AppText numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: 12.5, lineHeight: 16, color: home.name }}>
          {t('home.walletName')}
        </AppText>
        <AppText numberOfLines={2} style={{ fontFamily: fonts.regular, fontSize: 11, lineHeight: 14, color: home.meta }}>
          {sub}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end', maxWidth: 130 }}>
        {amount ? (
          <>
            <AppText style={{ fontFamily: fonts.medium, fontSize: 10.5, lineHeight: 13, color: home.meta }}>{t('wallet.available')}</AppText>
            <AppText numberOfLines={1} style={{ fontFamily: fonts.bold, fontSize: 14, lineHeight: 18, color: home.amount }}>
              {amount}
            </AppText>
            {more > 0 ? <AppText style={{ fontFamily: fonts.regular, fontSize: 10.5, lineHeight: 13, color: home.meta }}>{t('home.walletMore', { count: more })}</AppText> : null}
          </>
        ) : null}
      </View>
      <RawIcon name="chevron-forward" size={17} color={home.chevron} />
    </Pressable>
  );
}
