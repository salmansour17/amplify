import { directionOf, isLocale, DEFAULT_LOCALE } from '@amplify/shared';
import { UiProvider } from '@amplify/ui';
import { useTranslation } from 'react-i18next';
import { App } from './App.tsx';
import { DesignPage } from './design/DesignPage.tsx';

/** Providers and a two-page switch until the router arrives with the app shell (task P0-08). */
export function Root() {
  const { t, i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  const page = window.location.pathname.startsWith('/design') ? <DesignPage /> : <App />;

  return (
    <UiProvider
      dir={directionOf(locale)}
      labels={{ notifications: t('ui.notifications'), dismiss: t('ui.dismiss') }}
    >
      {page}
    </UiProvider>
  );
}
