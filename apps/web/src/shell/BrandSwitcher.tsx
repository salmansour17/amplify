import { Select, cx, focusRing } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useWorkspace } from '../workspace/Workspace.tsx';

/**
 * Which organisation and brand the work is for (P1-01). The organisation picker appears only for
 * someone in more than one; an agency moves between its clients' brands here.
 */
export function BrandSwitcher({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  const { t } = useTranslation();
  const { me, organization, brands, brand, selectOrganization, selectBrand } = useWorkspace();
  const organizations = me?.organizations ?? [];

  return (
    <div className="flex flex-col gap-2">
      {organizations.length > 1 && organization ? (
        <Select
          label={t('workspace.organization')}
          hideLabel
          value={organization.id}
          onValueChange={selectOrganization}
          options={organizations.map((org) => ({ value: org.id, label: org.name }))}
        />
      ) : null}
      {brand ? (
        <Select
          label={t('shell.brand')}
          hideLabel
          value={brand.id}
          onValueChange={selectBrand}
          options={brands.map((item) => ({ value: item.id, label: item.name }))}
        />
      ) : null}
      {organization ? (
        <Link
          to="/brands"
          onClick={onNavigate}
          className={cx('px-3 text-xs text-muted hover:text-primary', focusRing)}
        >
          {brand ? t('brands.manage') : t('brands.addFirst')}
        </Link>
      ) : null}
    </div>
  );
}
