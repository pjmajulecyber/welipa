import { useTranslation } from 'react-i18next';
import { Image, Pressable, View } from 'react-native';

import { welipaLogo } from '@/assets/optionalAssets';
import { AppText, BrandMark, Icon } from '@/components';
import { useTheme } from '@/theme';

import { RawIcon } from './RawIcon';

/** Logo and tagline on the left; notifications and the customer's avatar on the right. */
export function HomeHeader({
  top,
  unread,
  initials,
  name,
  onBell,
  onAvatar,
}: {
  top: number;
  unread: number;
  initials: string | null;
  name: string | null;
  onBell: () => void;
  onAvatar: () => void;
}) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  return (
    <View style={{ paddingTop: top, paddingBottom: 25, paddingLeft: 21, paddingRight: 18, flexDirection: 'row', alignItems: 'center', minHeight: top + 82 }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, minWidth: 0 }} accessible accessibilityRole="image" accessibilityLabel={`${t('home.logoA11y')}. ${t('home.tagline')}`}>
        {welipaLogo ? (
          <Image source={welipaLogo} style={{ width: 39, height: 33 }} resizeMode="contain" accessible={false} />
        ) : (
          <BrandMark size={36} />
        )}
        <View style={{ flexShrink: 1 }}>
          <AppText style={{ fontFamily: fonts.extrabold, fontSize: 23, lineHeight: 24, color: home.onHeader, letterSpacing: 0.2 }} numberOfLines={1}>
            {t('common.appName').toUpperCase()}
          </AppText>
          <AppText style={{ fontFamily: fonts.regular, fontSize: 10.5, lineHeight: 13, color: home.onHeaderMuted }} numberOfLines={1}>
            {t('home.tagline')}
          </AppText>
        </View>
      </View>
      <Pressable
        onPress={onBell}
        accessibilityRole="button"
        accessibilityLabel={unread > 0 ? t('home.notificationsUnread', { count: unread }) : t('home.notifications')}
        style={({ pressed }) => ({ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1, marginRight: 5 })}>
        <View>
          <RawIcon name="notifications-outline" size={27} color={home.onHeader} />
          {unread > 0 ? (
            <View style={{ position: 'absolute', top: 0, right: 0, width: 9.5, height: 9.5, borderRadius: 5, backgroundColor: home.notificationDot }} />
          ) : null}
        </View>
      </Pressable>
      <Pressable
        onPress={onAvatar}
        accessibilityRole="button"
        accessibilityLabel={name ? t('home.profileA11y', { name }) : t('home.profileA11yNoName')}
        hitSlop={4}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
        <View style={{ width: 41, height: 41, borderRadius: 21, borderWidth: 2, borderColor: home.avatarRing, backgroundColor: home.avatarBg, alignItems: 'center', justifyContent: 'center' }}>
          {initials ? (
            <AppText style={{ fontFamily: fonts.bold, fontSize: 15, lineHeight: 18, color: home.avatarInk }} allowFontScaling={false}>
              {initials}
            </AppText>
          ) : (
            <Icon name="person" size={20} color="primary" />
          )}
        </View>
      </Pressable>
    </View>
  );
}
