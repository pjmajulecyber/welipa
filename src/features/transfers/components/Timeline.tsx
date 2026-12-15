import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { TimelineEvent } from '@/api/schemas';
import { AppText, Icon } from '@/components';
import { TONE_COLORS } from '@/components/StatusBadge';
import { formatDate, formatTime } from '@/lib/dates';
import { useTheme } from '@/theme';

import { presentStatus, statusLabelKey } from '../status';

/** Status history, newest last. Consecutive events with the same customer label are merged. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  const { t } = useTranslation();
  const { colors, space } = useTheme();
  const merged = events.filter((e, i) => i === 0 || presentStatus(e.status).key !== presentStatus(events[i - 1]?.status ?? '').key || !!e.note);
  return (
    <View style={{ paddingHorizontal: space[4], paddingVertical: space[3] }}>
      {merged.map((e, i) => {
        const p = presentStatus(e.status);
        const last = i === merged.length - 1;
        const at = new Date(e.at);
        return (
          <View key={`${e.status}-${e.at}-${i}`} style={{ flexDirection: 'row', gap: space[3] }}>
            <View style={{ alignItems: 'center', width: 22 }}>
              <Icon name={p.icon} size={20} color={TONE_COLORS[p.tone].fg} />
              {!last ? <View style={{ flex: 1, width: 2, backgroundColor: colors.line, marginVertical: 2 }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: last ? 0 : space[3], gap: 2 }}>
              <AppText weight={last ? 'semibold' : 'regular'}>{t(statusLabelKey(e.status).label)}</AppText>
              <AppText variant="meta" color="muted">
                {formatDate(at, t)}, {formatTime(at)}
              </AppText>
              {e.note ? (
                <AppText variant="meta" color="muted">
                  {e.note}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
