import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { Card } from '@/api/schemas';
import { AppText } from '@/components';
import { useTheme } from '@/theme';

import { cardName } from '../../payments/sources';
import { brandName, cardExpiry } from '../format';

/** A card as a solid plum tile. Shows only what the processor returned: brand, last 4, expiry. */
export function CardTile({ card, onPress }: { card: Card; onPress?: () => void }) {
  const { t } = useTranslation();
  const { home, fonts, radius, space } = useTheme();
  const funding = t(`cards.funding.${card.funding}`);
  const muted = { color: home.onCardMuted, fontFamily: fonts.medium, fontSize: 12.5, lineHeight: 17 };
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${t('cards.a11yCard', { card: cardName(card), funding, date: cardExpiry(card) })}${card.isDefault ? `, ${t('cards.default')}` : ''}${card.status !== 'ACTIVE' ? `, ${t(`cards.status.${card.status}`)}` : ''}`}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        backgroundColor: home.cardMid,
        borderRadius: radius.surface,
        borderWidth: 1,
        borderColor: home.cardBorder,
        padding: space[4],
        gap: space[4],
        minHeight: 132,
        opacity: pressed ? 0.85 : card.status === 'ACTIVE' ? 1 : 0.7,
      })}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[2] }}>
        <AppText style={{ color: home.onCard, fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 }}>{brandName(card.brand)}</AppText>
        {card.isDefault ? (
          <View style={{ backgroundColor: home.pillBg, borderColor: home.pillBorder, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 }}>
            <AppText style={{ color: home.onCard, fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 15 }}>{t('cards.default')}</AppText>
          </View>
        ) : null}
      </View>
      <AppText style={{ color: home.onCard, fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: 1.5 }}>•••• •••• •••• {card.last4}</AppText>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space[2] }}>
        <AppText style={muted}>
          {funding}
          {card.issuerName ? ` · ${card.issuerName}` : ''}
        </AppText>
        <AppText style={muted}>{card.status === 'ACTIVE' ? t('cards.expires', { date: cardExpiry(card) }) : t(`cards.status.${card.status}`)}</AppText>
      </View>
    </Pressable>
  );
}
