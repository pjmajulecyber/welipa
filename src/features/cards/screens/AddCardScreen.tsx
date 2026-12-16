import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Banner, Button, Card, Screen } from '@/components';
import { errorMessage } from '@/lib/errorMessage';
import { logger } from '@/lib/logger';
import { useTheme } from '@/theme';

import { cardName } from '../../payments/sources';
import { openHostedCardPage } from '../hosted';
import { useCardEnrollment, useStartCardEnrollment } from '../hooks';

/**
 * Adding a card hands off to the card processor's hosted page. Welipa has no card-number or CVV
 * field anywhere; it only learns the result (brand, last 4, expiry) from the backend.
 */
export function AddCardScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { space } = useTheme();
  const start = useStartCardEnrollment();
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [openError, setOpenError] = useState(false);
  const enrollment = useCardEnrollment(enrollmentId);
  const e = enrollment.data;

  const open = async (url: string) => {
    setOpenError(false);
    try {
      await openHostedCardPage(url);
    } catch (err) {
      logger.warn('card page open failed', { reason: err instanceof Error ? err.message : 'unknown' });
      setOpenError(true);
    }
  };

  const begin = async () => {
    try {
      const created = await start.mutateAsync();
      setEnrollmentId(created.id);
      await open(created.hostedUrl);
    } catch {
      // start.error is shown below
    }
  };

  const restart = () => {
    setEnrollmentId(null);
    start.reset();
  };

  const processor = e?.processor ?? start.data?.processor ?? t('cards.addProcessorFallback');
  const steps = [t('cards.addStep1'), t('cards.addStep2'), t('cards.addStep3')];

  const footer =
    e?.status === 'COMPLETED' ? (
      <Button label={t('common.done')} onPress={() => router.back()} />
    ) : e?.status === 'FAILED' || e?.status === 'EXPIRED' ? (
      <Button label={t('cards.addAgain')} onPress={restart} />
    ) : enrollmentId && e ? (
      <Button label={t('cards.addReopen')} variant="secondary" onPress={() => void open(e.hostedUrl)} />
    ) : (
      <Button label={t('cards.addOpen')} icon="open-outline" loading={start.isPending} onPress={() => void begin()} />
    );

  return (
    <Screen title={t('cards.addTitle')} back footer={footer}>
      <AppText>{t('cards.addIntro', { processor })}</AppText>
      <AppText color="muted">{t('cards.addAccepted')}</AppText>
      <Card>
        <View style={{ gap: space[3] }}>
          {steps.map((s, i) => (
            <View key={s} style={{ flexDirection: 'row', gap: space[3] }}>
              <AppText weight="bold" color="primary">
                {i + 1}
              </AppText>
              <AppText style={{ flex: 1 }}>{s}</AppText>
            </View>
          ))}
        </View>
      </Card>

      {e?.status === 'PENDING' ? <Banner tone="checking" icon="time-outline" body={t('cards.addWaiting')} /> : null}
      {e?.status === 'COMPLETED' && e.card ? <Banner tone="success" icon="checkmark-circle" body={t('cards.addDone', { card: cardName(e.card) })} /> : null}
      {e?.status === 'FAILED' ? <Banner tone="danger" title={t('cards.addFailed')} body={e.failureReason ?? undefined} /> : null}
      {e?.status === 'EXPIRED' ? <Banner tone="neutral" body={t('cards.addExpired')} /> : null}
      {start.isError ? <Banner tone="danger" body={errorMessage(start.error, t)} /> : null}
      {openError ? <Banner tone="danger" body={t('cards.openError')} /> : null}

      <Banner tone="neutral" icon="lock-closed-outline" body={t('cards.safety')} />
    </Screen>
  );
}
