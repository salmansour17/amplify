import { Button, Logo } from '@amplify/ui';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** The frame for the sign-in and sign-up pages: logo, language switch and one centred card. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const other = i18n.language === 'ar' ? 'en' : 'ar';

  useEffect(() => {
    document.title = `${title} | ${t('app.name')}`;
  }, [title, t]);

  return (
    <div className="flex min-h-dvh flex-col bg-surface px-4 py-6 text-ink">
      <header className="flex items-center justify-between gap-3">
        <Logo name={t('app.name')} />
        <Button
          variant="ghost"
          size="sm"
          lang={other}
          onClick={() => void i18n.changeLanguage(other)}
        >
          {t('app.switchLanguage')}
        </Button>
      </header>
      <main id="main" className="flex flex-1 items-center justify-center py-8">
        <div className="w-full max-w-sm rounded-lg border border-line bg-ground p-6 shadow-card sm:p-8">
          <h1 className="mb-1 font-display text-2xl font-semibold">{title}</h1>
          <p className="mb-6 text-sm text-muted">{t('app.tagline')}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

/** A line with a word in the middle, between two ways to sign in. */
export function OrDivider() {
  const { t } = useTranslation();
  return (
    <div className="my-5 flex items-center gap-3 text-sm text-muted" role="separator">
      <span className="h-px flex-1 bg-line" />
      {t('auth.or')}
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** A short message in place of the form, such as "check your email". */
export function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div role="status" className="rounded-md bg-accent-soft p-4">
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-ink">{body}</p>
    </div>
  );
}
