import { Navigate, useLocation } from '@tanstack/react-router';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from './AuthProvider.tsx';
import { validateAuthSearch } from './redirect.tsx';

/**
 * Shows its children only to a signed-in person; everyone else goes to the sign-in page, which
 * brings them back here afterwards.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { status } = useAuth();
  const href = useLocation({ select: (location) => location.href });
  // Kept from the first render: once the redirect starts, the location is already the sign-in
  // page, and a new search object on every render would make Navigate navigate again.
  const [search] = useState(() => validateAuthSearch({ redirect: href }));
  if (status === 'loading') {
    return (
      <div
        role="status"
        className="flex min-h-dvh items-center justify-center bg-surface text-muted"
      >
        {t('auth.loading')}
      </div>
    );
  }
  if (status !== 'signed-in') {
    return <Navigate to="/sign-in" search={search} />;
  }
  return children;
}
