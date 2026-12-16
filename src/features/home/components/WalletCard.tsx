import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components';
import { useTheme } from '@/theme';

import { tintColours } from './AccountCard';
import { RawIcon } from './RawIcon';

/**
 * Welipa does not hold money, so there is no wallet balance to show. The card keeps the
 * design but says "Not available yet" where an amount would be; tapping explains why.
 * Rendered only when FEATURE_WALLET is on (demo mode).
 */
export function WalletCard({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  const colours = tintColours(home, 'wallet');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${t('home.walletName')}, ${t('home.walletSub')}, ${t('home.notAvailableYet')}`}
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
          {t('home.walletSub')}
        </AppText>
      </View>
      <AppText style={{ maxWidth: 76, textAlign: 'right', fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: home.meta }}>{t('home.notAvailableYet')}</AppText>
      <RawIcon name="chevron-forward" size={17} color={home.chevron} />
    </Pressable>
  );
}
