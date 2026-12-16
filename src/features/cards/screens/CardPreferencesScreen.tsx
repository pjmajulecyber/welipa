import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { CardPreferences, SourceKind } from '@/api/schemas';
import { AppText, Banner, Card, ChoiceList, Divider, ErrorState, LoadingRows, Screen, ToggleRow } from '@/components';
import { useTheme } from '@/theme';

import { useCardPreferences, useUpdateCardPreferences } from '../hooks';

const SOURCES: SourceKind[] = ['WALLET', 'CARD', 'ACCOUNT'];

export function CardPreferencesScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const prefs = useCardPreferences();
  const update = useUpdateCardPreferences();
  const p = prefs.data;
  const set = (patch: Partial<CardPreferences>) => update.mutate(patch);

  return (
    <Screen title={t('cards.prefsTitle')} back onRefresh={() => void prefs.refetch()}>
      {prefs.isPending ? (
        <Card padded={false}>
          <LoadingRows rows={3} />
        </Card>
      ) : prefs.isError || !p ? (
        <ErrorState onRetry={() => void prefs.refetch()} />
      ) : (
        <>
          <View style={{ gap: space[2] }}>
            <AppText variant="subheading" accessibilityRole="header">
              {t('cards.prefsSuggest')}
            </AppText>
            <AppText variant="meta" color="muted">
              {t('cards.prefsSuggestBody')}
            </AppText>
            <ChoiceList
              label={t('cards.prefsSuggest')}
              value={p.preferredMerchantSource}
              onChange={(v) => set({ preferredMerchantSource: v })}
              choices={SOURCES.map((s) => ({ value: s, label: t(`cards.prefSource.${s}`) }))}
            />
          </View>
          <Card padded={false}>
            <ToggleRow label={t('cards.prefsOnline')} description={t('cards.prefsOnlineBody')} value={p.allowOnlinePayments} onChange={(v) => set({ allowOnlinePayments: v })} disabled={update.isPending} />
            <Divider inset={space[4]} />
            <ToggleRow label={t('cards.prefsNotify')} description={t('cards.prefsNotifyBody')} value={p.notifyEveryCardPayment} onChange={(v) => set({ notifyEveryCardPayment: v })} disabled={update.isPending} />
          </Card>
          {update.isError ? <Banner tone="danger" body={t('cards.prefsError')} /> : null}
        </>
      )}
    </Screen>
  );
}
