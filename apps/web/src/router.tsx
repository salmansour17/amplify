import { DEFAULT_LOCALE, directionOf, isLocale } from '@amplify/shared';
import { UiProvider } from '@amplify/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Outlet,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  type RouterHistory,
} from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { RequireAuth } from './auth/RequireAuth.tsx';
import { validateAuthSearch } from './auth/redirect.tsx';
import { BrandBrainPage } from './brands/BrandBrainPage.tsx';
import { BrandsPage } from './brands/BrandsPage.tsx';
import { InvitePage } from './invitations/InvitePage.tsx';
import { SignInPage } from './auth/SignInPage.tsx';
import { SignUpPage } from './auth/SignUpPage.tsx';
import { DesignPage } from './design/DesignPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { PlaceholderPage } from './pages/PlaceholderPage.tsx';
import { AppShell } from './shell/AppShell.tsx';
import { StrategyPage } from './strategy/StrategyPage.tsx';
import { ApprovalsPage } from './approvals/ApprovalsPage.tsx';
import { CalendarPage } from './calendar/CalendarPage.tsx';
import { CyclePage } from './cycles/CyclePage.tsx';
import { CyclesPage } from './cycles/CyclesPage.tsx';
import { TodayPage } from './today/TodayPage.tsx';

interface RouterContext {
  /** API data for the signed-in pages (P1-01): one cache per router. */
  queryClient: QueryClient;
}

function RootLayout() {
  const { t, i18n } = useTranslation();
  const { queryClient } = rootRoute.useRouteContext();
  const locale = isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
  return (
    <QueryClientProvider client={queryClient}>
      <UiProvider
        dir={directionOf(locale)}
        labels={{ notifications: t('ui.notifications'), dismiss: t('ui.dismiss') }}
      >
        <Outlet />
      </UiProvider>
    </QueryClientProvider>
  );
}

const rootRoute = createRootRouteWithContext<RouterContext>()({ component: RootLayout });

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
  component: TodayPage,
});
const strategyRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/strategy',
  component: StrategyPage,
});
const cyclesRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/cycles',
  component: CyclesPage,
});
/** One weekly cycle with its two approval gates. */
const cycleRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/cycles/$cycleId',
  component: function CycleRoute() {
    const { cycleId } = cycleRoute.useParams();
    return <CyclePage cycleId={cycleId} />;
  },
});
const calendarRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/calendar',
  component: CalendarPage,
});
const approvalsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/approvals',
  component: ApprovalsPage,
});
const brandRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/brand',
  component: BrandBrainPage,
});
/** The organisation's brands (P1-01), reached from the brand switcher. */
const brandsRoute = createRoute({
  getParentRoute: () => shellRoute,
  path: '/brands',
  component: BrandsPage,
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
    cycleRoute,
    calendarRoute,
    approvalsRoute,
    brandRoute,
    brandsRoute,
    analyticsRoute,
  ]),
  signInRoute,
  signUpRoute,
  inviteRoute,
  designRoute,
]);

export function createAppRouter(history?: RouterHistory) {
  const queryClient = new QueryClient({
    // One retry: a failed call shows its error soon instead of after a long wait.
    defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
  });
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultNotFoundComponent: NotFoundPage,
    ...(history ? { history } : {}),
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
