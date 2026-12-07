import {
  Button,
  Dialog,
  DialogTrigger,
  Logo,
  MenuIcon,
  SheetContent,
  cx,
  focusRing,
} from '@amplify/ui';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../auth/AuthProvider.tsx';
import { CreateOrganization } from '../workspace/CreateOrganization.tsx';
import { WorkspaceProvider, useWorkspace } from '../workspace/Workspace.tsx';
import { BrandSwitcher } from './BrandSwitcher.tsx';
import { ChatLine } from './ChatLine.tsx';
import { NAV, navItemFor } from './nav.ts';

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-5">
      <Logo name={t('app.name')} className="px-2" />
      <BrandSwitcher onNavigate={onNavigate} />
      <nav aria-label={t('shell.nav')}>
        <ul className="flex flex-col gap-0.5">
          {NAV.map((item) => (
            <li key={item.id}>
              <Link
                to={item.path}
                activeOptions={{ exact: true }}
                onClick={onNavigate}
                className={cx(
                  'flex items-center rounded-md px-3 py-2 text-sm text-muted transition-colors hover:bg-surface hover:text-ink',
                  'data-[status=active]:bg-blush data-[status=active]:font-semibold data-[status=active]:text-primary',
                  focusRing,
                )}
              >
                {t(`nav.${item.id}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/** Pages that are not sidebar sections, with their titles. */
const OTHER_PAGES: Record<string, string> = { '/brands': 'brands.title' };

/**
 * The frame around every signed-in page: sidebar with the brand switcher and sections, a top bar,
 * the page, and the co-founder chat line. Below 1024px the sidebar becomes a drawer.
 */
export function AppShell() {
  return (
    <WorkspaceProvider>
      <Shell />
    </WorkspaceProvider>
  );
}

function Shell() {
  const { t, i18n } = useTranslation();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const { api } = useAuth();
  const workspace = useWorkspace();

  const current = navItemFor(pathname);
  const other = OTHER_PAGES[pathname.replace(/\/+$/, '')];
  const title = current ? t(`nav.${current.id}`) : other ? t(other) : t('pages.notFound.title');

  useEffect(() => {
    document.title = `${title} | ${t('app.name')}`;
  }, [title, t]);

  return (
    <div className="min-h-dvh bg-surface text-ink lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-ground px-4 py-2 font-semibold shadow-raised focus:not-sr-only focus:fixed focus:top-3 focus:start-3"
      >
        {t('shell.skip')}
      </a>

      <aside className="sticky top-0 hidden h-dvh overflow-y-auto border-e border-line bg-ground px-3 py-5 lg:block">
        <Sidebar />
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-ground px-4 py-3 lg:static lg:border-0 lg:bg-transparent lg:px-8 lg:pt-7 lg:pb-2">
          <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden"
                aria-label={t('shell.openMenu')}
              >
                <MenuIcon className="size-5" />
              </Button>
            </DialogTrigger>
            <SheetContent title={t('shell.nav')} closeLabel={t('shell.closeMenu')}>
              <Sidebar
                onNavigate={() => {
                  setMenuOpen(false);
                }}
              />
            </SheetContent>
          </Dialog>
          <h1 className="min-w-0 flex-1 truncate font-display text-xl font-semibold lg:text-2xl">
            {title}
          </h1>
          <Button
            variant="ghost"
            size="sm"
            lang={i18n.language === 'ar' ? 'en' : 'ar'}
            onClick={() => void i18n.changeLanguage(i18n.language === 'ar' ? 'en' : 'ar')}
          >
            {t('app.switchLanguage')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void api?.signOut()}>
            {t('auth.signOut')}
          </Button>
        </header>

        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none lg:px-8">
          {workspace.status === 'no-organization' ? <CreateOrganization /> : <Outlet />}
        </main>

        <div className="sticky bottom-0 px-4 pb-4 lg:px-8 lg:pb-6">
          <ChatLine
            key={workspace.brand?.id ?? ''}
            brand={workspace.brand?.name ?? workspace.organization?.name ?? t('shell.yourBusiness')}
            orgId={workspace.organization?.id ?? ''}
            brandId={workspace.brand?.id ?? ''}
          />
        </div>
      </div>
    </div>
  );
}
