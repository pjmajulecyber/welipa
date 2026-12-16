import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import type { Account, Provider, Transfer } from '@/api/schemas';
import { AppText, MoneyText, StatusBadge } from '@/components';
import { formatRelative } from '@/lib/dates';
import { useTheme } from '@/theme';

import { RawIcon } from './RawIcon';

import { providerName } from '../../accounts/names';
import { destinationName } from '../../transfers/names';
import { presentStatus, statusLabelKey } from '../../transfers/status';

const TONE_BORDER = { pending: 'pending', checking: 'checking', danger: 'danger', success: 'success', neutral: 'line' } as const;

export function AttentionCard({
  transfer,
  accounts,
  providers,
  onOpen,
}: {
  transfer: Transfer;
  accounts: Map<string, Account>;
  providers: Map<string, Provider>;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const { colors, fonts, home } = useTheme();
  const p = presentStatus(transfer.status);
  const sourceProvider = providerName(providers.get(transfer.sourceProviderId));
  return (
    <View
      style={{
        gap: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderLeftWidth: 4,
        borderColor: colors[TONE_BORDER[p.tone]],
        backgroundColor: colors.surface,
        paddingVertical: 12,
        paddingLeft: 15,
        paddingRight: 13,
      }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <StatusBadge status={transfer.status} />
        <AppText style={{ fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: home.meta }}>{formatRelative(transfer.createdAt, t)}</AppText>
      </View>
      <View>
        <MoneyText amount={transfer.amount} currency={transfer.currency} style={{ fontFamily: fonts.bold, fontSize: 15, lineHeight: 19, color: home.amount }} />
        <AppText style={{ fontFamily: fonts.medium, fontSize: 11, lineHeight: 14, color: home.meta }}>
          {t('home.transferTo', { name: destinationName(transfer, accounts, providers) })}
        </AppText>
      </View>
      <AppText style={{ fontFamily: fonts.regular, fontSize: 12, lineHeight: 16.5, color: home.name }}>
        {t(statusLabelKey(transfer.status).hint, { provider: sourceProvider })}
      </AppText>
      <Pressable
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={t('home.viewTransfer')}
        hitSlop={{ top: 7, bottom: 7 }}
        style={({ pressed }) => ({
          minHeight: 34,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: home.outlineBorder,
          opacity: pressed ? 0.7 : 1,
        })}>
        <AppText style={{ fontFamily: fonts.semibold, fontSize: 12.5, lineHeight: 16, color: home.outlineInk }}>{t('home.viewTransfer')}</AppText>
        <RawIcon name="arrow-forward" size={15} color={home.outlineInk} />
      </Pressable>
    </View>
  );
}
