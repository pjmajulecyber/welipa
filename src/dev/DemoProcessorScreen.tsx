import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TestCardKey } from '@/api/mock/control';
import { AppText, Button, Screen } from '@/components';

import { DEV_TOOLS_ENABLED } from './flags';

function control() {
  // Lazy, as in DevToolsScreen: production and http builds never load the mock.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('@/api/mock/control') as typeof import('@/api/mock/control')).mockControl;
}

/**
 * Demo builds only: stands in for the card processor's hosted page. There is no card-number or
 * CVV field; the tester picks a test card and the mock backend records only brand/last 4/expiry.
 */
export function DemoProcessorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState<string | null>(null);
  if (!DEV_TOOLS_ENABLED || !id) return null;

  const finish = async (key: TestCardKey | 'cancel') => {
    setBusy(key);
    try {
      if (key === 'cancel') await control().cancelCardEnrollment(id);
      else await control().completeCardEnrollment(id, key);
    } finally {
      setBusy(null);
      router.back();
    }
  };

  return (
    <Screen title={t('devProcessor.title')} back>
      <AppText color="muted">{t('devProcessor.body')}</AppText>
      <Button label={t('devProcessor.visa')} loading={busy === 'visa-debit'} disabled={!!busy} onPress={() => void finish('visa-debit')} />
      <Button label={t('devProcessor.mc')} variant="secondary" loading={busy === 'mc-credit'} disabled={!!busy} onPress={() => void finish('mc-credit')} />
      <Button label={t('devProcessor.declined')} variant="secondary" loading={busy === 'declined'} disabled={!!busy} onPress={() => void finish('declined')} />
      <Button label={t('devProcessor.cancel')} variant="ghost" disabled={!!busy} onPress={() => void finish('cancel')} />
    </Screen>
  );
}
