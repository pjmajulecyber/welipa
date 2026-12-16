import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home', 'home-outline'],
  accounts: ['wallet', 'wallet-outline'],
  transfer: ['swap-horizontal', 'swap-horizontal-outline'],
  activity: ['time', 'time-outline'],
  profile: ['person', 'person-outline'],
};

/** Bottom tab bar styled after docs/design/home-reference.png. */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const theme = useTheme();
  const home = theme.home;
  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { backgroundColor: home.tabBarBg, borderTopColor: home.tabBarBorder, paddingBottom: Math.max(insets.bottom, 6) },
      ]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const options = descriptors[route.key]?.options;
        const label = typeof options?.title === 'string' ? options.title : route.name;
        const pair = ICONS[route.name] ?? ICONS.index!;
        const color = focused ? home.tabActive : home.tabInactive;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={onPress}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            style={styles.item}>
            <View style={[styles.topLine, focused && { backgroundColor: home.tabIndicator }]} />
            <Ionicons name={focused ? pair[0] : pair[1]} size={24} color={color} />
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[styles.label, { color, fontFamily: focused ? theme.fonts.semibold : theme.fonts.medium }]}>
              {label}
            </Text>
            <View style={[styles.underline, focused && { backgroundColor: home.tabIndicator }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', minHeight: 56, paddingTop: 7, gap: 2 },
  topLine: { position: 'absolute', top: 0, width: 57, height: 3, borderRadius: 2 },
  label: { fontSize: 10.5, lineHeight: 13 },
  underline: { width: 22, height: 2, borderRadius: 1, marginTop: 2 },
});
