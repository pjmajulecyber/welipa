import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './en.json';
import sw from './sw.json';

export type Language = 'en' | 'sw';
export const LANGUAGES: Language[] = ['en', 'sw'];

export const resources = { en: { translation: en }, sw: { translation: sw } } as const;

export function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'sw' ? 'sw' : 'en';
}

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
