import { DEFAULT_LOCALE, directionOf, isLocale } from '@amplify/shared';
import { UiProvider } from '@amplify/ui';
import {
  Outlet,
  createRootRoute,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { RequireAuth } from './auth/RequireAuth.tsx';
import { validateAuthSearch } from './auth/redirect.tsx';
import { InvitePage } from './invitations/InvitePage.tsx';
import { SignInPage } from './auth/SignInPage.tsx';
import { SignUpPage } from './auth/SignUpPage.tsx';
import { DesignPage } from './design/DesignPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { PlaceholderPage } from './pages/PlaceholderPage.tsx';
import { AppShell } from './shell/AppShell.tsx';

function RootLayout() {
  const { t, i18n } = useTranslation();
  const locale = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  return (
    <UiProvider
      dir={directionOf(locale)}
      labels={{ notifications: t('ui.notifications'), dismiss: t('ui.dismiss') }}
    >
      <Outlet />
    </UiProvider>
  );
}

const rootRoute = createRootRoute({ component: RootLayout });

const shellRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'shell',
  component: function SignedInShell() {
    return (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    );
  },
  notFoundComponent: NotFoundPage,
});

const page = (id: Parameters<typeof PlaceholderPage>[0]['id']) =>
  function Page() {
    return <PlaceholderPage id={id} />;
  };

const todayRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/',
  component: page('today'),
});
const strategyRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/strategy',
  component: page('strategy'),
});
const cyclesRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/cycles',
  component: page('cycles'),
});
const calendarRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/calendar',
  component: page('calendar'),
});
const approvalsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/approvals',
  component: page('approvals'),
});
const brandRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/brand',
  component: page('brand'),
});
const analyticsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/analytics',
  component: page('analytics'),
});

/** Sign-in and sign-up (P0-14), outside the shell. */
const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  validateSearch: validateAuthSearch,
  component: SignInPage,
});
const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-up',
  validateSearch: validateAuthSearch,
  component: SignUpPage,
});

/** Accepting an invitation (P0-16): signed in, but outside the shell, since the person may not
 * belong to any organisation yet. */
const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invite/$token',
  component: function InviteRoute() {
    const { token } = inviteRoute.useParams();
    return (
      <RequireAuth>
        <InvitePage token={token} />
      </RequireAuth>
    );
  },
});

/** The component gallery from task P0-07, outside the shell. */
const designRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/design',
  component: DesignPage,
});

export const routeTree = rootRoute.addChildren([
  shellRoute.addChildren([
    todayRoute,
    strategyRoute,
    cyclesRoute,
    calendarRoute,
    approvalsRoute,
    brandRoute,
    analyticsRoute,
  ]),
  signInRoute,
  signUpRoute,
  inviteRoute,
  designRoute,
]);

export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    defaultNotFoundComponent: NotFoundPage,
    ...(history ? { history } : {}),
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
