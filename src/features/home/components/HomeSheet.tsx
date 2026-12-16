import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components';
import { useTheme } from '@/theme';

import { RawIcon, type RawIconName } from './RawIcon';

export type SheetItem = { key: string; label: string; icon: RawIconName; onPress: () => void };

/** A bottom sheet for Home's "More" menu and its "not available yet" explanations. */
export function HomeSheet({ visible, title, body, items, onClose }: { visible: boolean; title: string; body?: string; items?: SheetItem[]; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors, space, fonts } = useTheme();
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled?.().then(setReduceMotion);
  }, []);
  return (
    <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: colors.scrim }} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      <View
        accessibilityViewIsModal
        style={{ backgroundColor: colors.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: space[4], paddingBottom: space[4] + insets.bottom, gap: space[3] }}>
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        {body ? <AppText color="muted">{body}</AppText> : null}
        {items?.map((it) => (
          <Pressable
            key={it.key}
            onPress={it.onPress}
            accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space[3], borderRadius: 12, paddingHorizontal: space[2], backgroundColor: pressed ? colors.primarySoft : 'transparent' })}>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
              <RawIcon name={it.icon} size={20} color={colors.primary} />
            </View>
            <AppText style={{ flex: 1, fontFamily: fonts.semibold }}>{it.label}</AppText>
            <RawIcon name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        ))}
        <Button variant={items ? 'secondary' : 'primary'} label={items ? t('common.close') : t('home.gotIt')} onPress={onClose} />
      </View>
    </Modal>
  );
}
