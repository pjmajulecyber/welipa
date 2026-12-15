import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Scenario } from '@/api/mock/scenarios';
import { AppText, Banner, Button, ChoiceList, Screen } from '@/components';
import { useTheme } from '@/theme';

import { DEV_TOOLS_ENABLED } from './flags';

function control() {
  // Loaded lazily so production and http builds never pull the mock in through this screen.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('@/api/mock/control') as typeof import('@/api/mock/control')).mockControl;
}
function scenarios(): readonly Scenario[] {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (require('@/api/mock/scenarios') as typeof import('@/api/mock/scenarios')).SCENARIOS;
}

/** Development builds in mock mode only: scenario switcher and demo data reset. */
export function DevToolsScreen() {
  const { t } = useTranslation();
  const { space } = useTheme();
  const qc = useQueryClient();
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (DEV_TOOLS_ENABLED) void control().getScenario().then(setScenario);
  }, []);

  if (!DEV_TOOLS_ENABLED) return null;

  const pick = async (s: Scenario) => {
    setScenario(s);
    await control().setScenario(s);
    await qc.invalidateQueries();
    setMessage(t('dev.scenarioSet', { name: t(`dev.scenarios.${s}.label`) }));
  };
  const reset = async (kind: 'seeded' | 'empty') => {
    await control().reset(kind);
    qc.clear();
    setMessage(t('dev.resetDone'));
  };

  return (
    <Screen title={t('dev.title')} back>
      <AppText color="muted">{t('dev.subtitle')}</AppText>
      {message ? <Banner tone="success" body={message} /> : null}
      <AppText variant="subheading" accessibilityRole="header">
        {t('dev.scenario')}
      </AppText>
      <ChoiceList<Scenario>
        label={t('dev.scenario')}
        value={scenario}
        onChange={(s) => void pick(s)}
        choices={scenarios().map((s) => ({ value: s, label: t(`dev.scenarios.${s}.label`), description: t(`dev.scenarios.${s}.hint`) }))}
      />
      <View style={{ gap: space[2] }}>
        <AppText variant="subheading" accessibilityRole="header">
          {t('dev.data')}
        </AppText>
        <Button variant="secondary" label={t('dev.resetEmpty')} onPress={() => void reset('empty')} />
        <Button variant="secondary" label={t('dev.resetSeeded')} onPress={() => void reset('seeded')} />
      </View>
    </Screen>
  );
}
