import { useTranslation } from 'react-i18next';

/** Placeholder home until the app shell (task P0-08) and the Today screen (task P4-01). */
export function App() {
  const { t, i18n } = useTranslation();
  const nextLanguage = i18n.language === 'ar' ? 'en' : 'ar';

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-6">
      <section className="rounded-lg border border-line bg-ground p-8 shadow-card">
        <h1 className="font-display text-3xl font-semibold">{t('app.name')}</h1>
        <p className="mt-2 text-lg text-muted">{t('app.tagline')}</p>
        <button
          type="button"
          className="mt-6 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => void i18n.changeLanguage(nextLanguage)}
        >
          {t('app.switchLanguage')}
        </button>
      </section>
    </main>
  );
}
