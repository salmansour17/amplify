import { Button, EmptyState, ErrorState } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Brand } from '../api/queries.ts';
import type { WorkspaceState } from './Workspace.tsx';
import { useWorkspace } from './Workspace.tsx';

/**
 * Renders its children for the current organisation and brand, or the state that stands in for
 * them: an error, nothing while loading, or a prompt to add the first brand.
 */
export function NeedsBrand({
  children,
}: {
  children: (workspace: {
    organization: NonNullable<WorkspaceState['organization']>;
    brand: Brand;
  }) => ReactNode;
}) {
  const { t } = useTranslation();
  const { status, organization, brand } = useWorkspace();
  if (status === 'error') {
    return (
      <ErrorState
        title={t('brands.loadFailed.title')}
        description={t('brands.loadFailed.body')}
        className="mx-auto max-w-3xl"
      />
    );
  }
  if (!organization) return null;
  if (!brand) {
    return (
      <EmptyState
        title={t('brands.empty.title')}
        description={t('brands.empty.body')}
        action={
          <Button asChild variant="primary">
            <Link to="/brands">{t('brands.addFirst')}</Link>
          </Button>
        }
        className="mx-auto max-w-3xl"
      />
    );
  }
  return <>{children({ organization, brand })}</>;
}

/** Dates in the interface language. Times are shown in the viewer's time zone. */
export function formatDay(date: string, language: string, withWeekday = false) {
  return new Intl.DateTimeFormat(language, {
    ...(withWeekday ? { weekday: 'long' } : {}),
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(date.length === 10 ? `${date}T00:00:00Z` : date));
}

export function formatTime(date: string, language: string) {
  return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(
    new Date(date),
  );
}
