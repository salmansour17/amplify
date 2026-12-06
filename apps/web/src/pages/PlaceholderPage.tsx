import { EmptyState } from '@amplify/ui';
import { useTranslation } from 'react-i18next';
import type { NavId } from '../shell/nav.ts';
import { NAV } from '../shell/nav.ts';

/** Stands in for a section until the phase that builds it. */
export function PlaceholderPage({ id }: { id: NavId }) {
  const { t } = useTranslation();
  const phase = NAV.find((item) => item.id === id)?.phase ?? 0;
  return (
    <EmptyState
      title={t(`nav.${id}`)}
      description={t('pages.soon', { phase })}
      className="mx-auto max-w-3xl"
    />
  );
}
