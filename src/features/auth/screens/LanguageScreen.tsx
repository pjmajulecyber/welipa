import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AppText, Button, ChoiceList, Screen } from '@/components';
import i18n, { deviceLanguage, type Language } from '@/i18n';
import { usePrefs } from '@/state/prefs';

export function LanguageScreen({ from: fromProp }: { from?: string } = {}) {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string }>();
  const from = fromProp ?? params.from;
  const current = usePrefs((s) => s.language);
  const setLanguage = usePrefs((s) => s.setLanguage);
  const [value, setValue] = useState<Language>(current ?? deviceLanguage());

  const pick = (l: Language) => {
    setValue(l);
    void i18n.changeLanguage(l);
  };

  return (
    <Screen
      title={t('language.title')}
      back={from === 'profile'}
      hideOffline
      footer={
        <Button
          label={t('common.continue')}
          onPress={() => {
            setLanguage(value);
            if (from === 'profile') router.back();
            else router.replace('/welcome');
          }}
        />
      }>
      <AppText color="muted">{t('language.subtitle')}</AppText>
      <ChoiceList<Language>
        label={t('language.title')}
        value={value}
        onChange={pick}
        choices={[
          { value: 'en', label: 'English' },
          { value: 'sw', label: 'Kiswahili' },
        ]}
      />
    </Screen>
  );
}
