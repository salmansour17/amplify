import { DEFAULT_LOCALE, LOCALES, directionOf, isLocale } from '@amplify/shared';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './locales/ar.json';
import en from './locales/en.json';

export const resources = { ar: { translation: ar }, en: { translation: en } } as const;

// Keep <html lang> and dir in step with the active language, so the layout flips to right to left.
i18n.on('languageChanged', (language) => {
  const locale = isLocale(language) ? language : DEFAULT_LOCALE;
  document.documentElement.lang = locale;
  document.documentElement.dir = directionOf(locale);
});

await i18n.use(initReactI18next).init({
  resources,
  lng: DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: LOCALES,
  interpolation: { escapeValue: false },
});

export default i18n;
