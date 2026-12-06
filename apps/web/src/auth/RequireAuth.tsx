import { Navigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from './AuthProvider.tsx';

/** Shows its children only to a signed-in person; everyone else goes to the sign-in page. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { status } = useAuth();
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
  if (status !== 'signed-in') return <Navigate to="/sign-in" />;
  return children;
}
