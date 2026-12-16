import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Divider } from './Divider';
import { Icon } from './Icon';

export type Choice<T extends string> = {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
  disabledReason?: string;
  /** Optional logo/monogram after the radio. Rows keep the same size. */
  leading?: ReactNode;
  /** Optional status after the text, e.g. a badge. */
  trailing?: ReactNode;
  /** Set false to keep a disabled row at full opacity (e.g. so a logo keeps its real colours). Default true. */
  dimWhenDisabled?: boolean;
  /** Extra words for screen readers (e.g. the status). */
  accessibilityExtra?: string;
};

/** Single-choice list (radio rows) inside a card, matching ListRow styling. */
export function ChoiceList<T extends string>({ choices, value, onChange, label }: { choices: Choice<T>[]; value: T | null; onChange: (v: T) => void; label: string }) {
  const { colors, radius, space, touch } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ backgroundColor: colors.surface, borderRadius: radius.surface, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
      {choices.map((c, i) => {
        const selected = c.value === value;
        return (
          <View key={c.value}>
            {i > 0 ? <Divider inset={space[4]} /> : null}
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: !!c.disabled }}
              accessibilityLabel={[c.label, c.description, c.accessibilityExtra, c.disabled ? c.disabledReason : null].filter(Boolean).join('. ')}
              disabled={c.disabled}
              onPress={() => onChange(c.value)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: touch + 8, paddingHorizontal: space[4], paddingVertical: space[3], backgroundColor: pressed ? colors.surfaceAlt : 'transparent', opacity: c.disabled && c.dimWhenDisabled !== false ? 0.6 : 1 })}>
              <Icon name={selected ? 'radio-button-on' : 'radio-button-off'} color={selected ? 'primary' : 'muted'} />
              {c.leading}
              <View style={{ flex: 1, gap: 2 }}>
                <AppText weight={selected ? 'semibold' : 'regular'}>{c.label}</AppText>
                {c.description ? (
                  <AppText variant="meta" color="muted">
                    {c.description}
                  </AppText>
                ) : null}
                {c.disabled && c.disabledReason ? (
                  <AppText variant="meta" color="muted">
                    {c.disabledReason}
                  </AppText>
                ) : null}
              </View>
              {c.trailing}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
