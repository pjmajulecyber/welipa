import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { IS_MOCK } from '@/api/config';
import { mockControl } from '@/api/mock/control';
import { AppText, Banner, Button, Card } from '@/components';
import { useTheme } from '@/theme';

/** Development-only tools. Grows into the full scenario switcher in later phases. */
export function DevTools() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const qc = useQueryClient();
  const [done, setDone] = useState(false);
  if (!__DEV__ || !IS_MOCK) return null;
  const reset = async (kind: 'seeded' | 'empty') => {
    await mockControl.reset(kind);
    qc.clear();
    setDone(true);
  };
  return (
    <Card style={{ gap: space[3] }}>
      <AppText variant="subheading" accessibilityRole="header">
        {t('dev.title')}
      </AppText>
      <AppText variant="meta" color="muted">
        {t('dev.subtitle')}
      </AppText>
      <Button variant="secondary" label={t('dev.resetSeeded')} onPress={() => void reset('seeded')} />
      <Button variant="secondary" label={t('dev.resetEmpty')} onPress={() => void reset('empty')} />
      {done ? (
        <View>
          <Banner tone="success" body={t('dev.resetDone')} />
        </View>
      ) : null}
    </Card>
  );
}
