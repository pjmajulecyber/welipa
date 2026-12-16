import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView } from 'react-native';

import type { Beneficiary } from '@/api/schemas';
import { AppText, Monogram } from '@/components';
import { useTheme } from '@/theme';

/** People the customer pays most, as one-tap starts for Send. Names only; identifiers stay masked. */
export function FrequentRecipients({ items, onPick }: { items: Beneficiary[]; onPick: (b: Beneficiary) => void }) {
  const { t } = useTranslation();
  const { home, fonts } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
      {items.map((b) => {
        const name = b.name ?? b.maskedIdentifier;
        const first = name.split(' ')[0] ?? name;
        return (
          <Pressable
            key={b.id}
            onPress={() => onPick(b)}
            accessibilityRole="button"
            accessibilityLabel={t('payments.sendTo', { name })}
            style={({ pressed }) => ({ width: 64, alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}>
            <Monogram name={name} size={48} />
            <AppText numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: 11.5, lineHeight: 14, color: home.name }}>
              {first}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
