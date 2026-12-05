import { useTranslation } from 'react-i18next';

/** Placeholder home until the app shell (task P0-08) and the Today screen (task P4-01). */
export function App() {
  const { t, i18n } = useTranslation();
  const nextLanguage = i18n.language === 'ar' ? 'en' : 'ar';

  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p>{t('app.tagline')}</p>
      <button type="button" onClick={() => void i18n.changeLanguage(nextLanguage)}>
        {t('app.switchLanguage')}
      </button>
    </main>
  );
}
