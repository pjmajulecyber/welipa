import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

export type RawIconName = ComponentProps<typeof Ionicons>['name'];

/** Decorative Ionicon in a Home palette colour (the shared Icon takes theme colour names only). */
export function RawIcon({ name, size, color }: { name: RawIconName; size: number; color: string }) {
  return <Ionicons name={name} size={size} color={color} accessibilityElementsHidden importantForAccessibility="no" />;
}
