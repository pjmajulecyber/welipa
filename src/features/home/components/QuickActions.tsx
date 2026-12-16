import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components';
import { useTheme } from '@/theme';

import { RawIcon, type RawIconName } from './RawIcon';

export type QuickAction = 'send' | 'receive' | 'scan' | 'merchant' | 'add';

/** `hide` drops actions the customer can't use (e.g. Add Money with no wallet). */
export function QuickActions({ onPress, hide = [] }: { onPress: (a: QuickAction) => void; hide?: QuickAction[] }) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  const items: { key: QuickAction; label: string; icon: RawIconName; bg: string; icon_: string; ink: string }[] = [
    { key: 'send', label: t('home.sendMoney'), icon: 'paper-plane-outline', bg: home.quickSendBg, icon_: home.quickSendIcon, ink: home.quickInk },
    { key: 'receive', label: t('home.receiveMoney'), icon: 'download-outline', bg: home.quickReceiveBg, icon_: home.quickReceiveIcon, ink: home.quickInk },
    { key: 'scan', label: t('home.scanPay'), icon: 'qr-code-outline', bg: home.quickScanBg, icon_: home.quickScanIcon, ink: home.quickInk },
    { key: 'merchant', label: t('home.payMerchant'), icon: 'storefront-outline', bg: home.quickActivityBg, icon_: home.quickActivityIcon, ink: home.quickActivityInk },
    { key: 'add', label: t('home.addMoney'), icon: 'add-circle-outline', bg: home.quickSendBg, icon_: home.quickSendIcon, ink: home.quickInk },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 7 }}>
      {items
        .filter((it) => !hide.includes(it.key))
        .map((it) => (
          <Pressable
            key={it.key}
            onPress={() => onPress(it.key)}
            accessibilityRole="button"
            accessibilityLabel={it.label}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 74,
              borderRadius: 12,
              backgroundColor: it.bg,
              alignItems: 'center',
              paddingTop: 12,
              paddingBottom: 9,
              paddingHorizontal: 2,
              gap: 7,
              opacity: pressed ? 0.8 : 1,
            })}>
            <RawIcon name={it.icon} size={22} color={it.icon_} />
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <AppText align="center" style={{ fontFamily: fonts.medium, fontSize: 10.5, lineHeight: 12.5, color: it.ink }}>
                {it.label.split(' ').length === 2 ? it.label.replace(' ', '\n') : it.label}
              </AppText>
            </View>
          </Pressable>
        ))}
    </View>
  );
}
