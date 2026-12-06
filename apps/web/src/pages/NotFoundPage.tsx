import { Button, EmptyState } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <EmptyState
      title={t('pages.notFound.title')}
      description={t('pages.notFound.body')}
      action={
        <Button asChild variant="primary">
          <Link to="/">{t('pages.notFound.action')}</Link>
        </Button>
      }
      className="mx-auto max-w-3xl"
    />
  );
}
