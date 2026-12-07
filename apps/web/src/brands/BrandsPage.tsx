import { Badge, Button, EmptyState, ErrorState, TextField } from '@amplify/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../api/client.ts';
import type { Brand } from '../api/queries.ts';
import { roleAtLeast, useBrandMutations } from '../api/queries.ts';
import { useWorkspace } from '../workspace/Workspace.tsx';

/** The error codes this page explains; anything else is a general failure. */
const KNOWN = new Set(['brand_limit', 'invalid_input']);

function useErrorText() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code =
      error instanceof ApiError && error.code && KNOWN.has(error.code) ? error.code : null;
    return code ? t(`brands.errors.${code}`) : t('brands.errors.generic');
  };
}

function BrandRow({ brand, orgId }: { brand: Brand; orgId: string }) {
  const { t } = useTranslation();
  const { organization, brand: current, selectBrand } = useWorkspace();
  const { update, archive, restore } = useBrandMutations(orgId);
  const errorText = useErrorText();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(brand.name);
  const canEdit = roleAtLeast(organization?.role, 'editor');
  const canArchive = roleAtLeast(organization?.role, 'admin');
  const failure = update.error ?? archive.error ?? restore.error;

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-ground p-4">
      {editing ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            update.mutate(
              { id: brand.id, name: name.trim() },
              {
                onSuccess: () => {
                  setEditing(false);
                },
              },
            );
          }}
        >
          <TextField
            label={t('brands.name')}
            value={name}
            maxLength={120}
            className="min-w-48 flex-1"
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Button type="submit" variant="primary" size="sm" disabled={update.isPending}>
            {t('brands.save')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setName(brand.name);
              setEditing(false);
            }}
          >
            {t('brands.cancel')}
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{brand.name}</p>
            {brand.website ? (
              <p className="truncate text-sm text-muted" dir="ltr">
                {brand.website}
              </p>
            ) : null}
          </div>
          {brand.archived ? <Badge>{t('brands.archived')}</Badge> : null}
          {!brand.archived && current?.id === brand.id ? (
            <Badge tone="brand">{t('brands.current')}</Badge>
          ) : null}
          {!brand.archived && current?.id !== brand.id ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                selectBrand(brand.id);
              }}
            >
              {t('brands.switchTo')}
            </Button>
          ) : null}
          {canEdit && !brand.archived ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setEditing(true);
              }}
            >
              {t('brands.rename')}
            </Button>
          ) : null}
          {canArchive ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={archive.isPending || restore.isPending}
              onClick={() => {
                if (brand.archived) restore.mutate(brand.id);
                else archive.mutate(brand.id);
              }}
            >
              {brand.archived ? t('brands.restore') : t('brands.archive')}
            </Button>
          ) : null}
        </div>
      )}
      {failure ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {errorText(failure)}
        </p>
      ) : null}
    </li>
  );
}

function AddBrand({ orgId }: { orgId: string }) {
  const { t } = useTranslation();
  const { selectBrand } = useWorkspace();
  const { create } = useBrandMutations(orgId);
  const errorText = useErrorText();
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border border-line bg-ground p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) {
          setNameError(t('brands.nameRequired'));
          return;
        }
        setNameError(undefined);
        create.mutate(
          { name: name.trim(), ...(website.trim() ? { website: website.trim() } : {}) },
          {
            onSuccess: (brand) => {
              setName('');
              setWebsite('');
              selectBrand(brand.id);
            },
          },
        );
      }}
    >
      <h2 className="font-display text-lg font-semibold">{t('brands.add')}</h2>
      <TextField
        label={t('brands.name')}
        value={name}
        maxLength={120}
        onChange={(event) => {
          setName(event.target.value);
        }}
        {...(nameError ? { error: nameError } : {})}
      />
      <TextField
        label={t('brands.website')}
        hint={t('brands.websiteHint')}
        type="url"
        dir="ltr"
        value={website}
        onChange={(event) => {
          setWebsite(event.target.value);
        }}
      />
      {create.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {errorText(create.error)}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={create.isPending} className="self-start">
        {t('brands.addSubmit')}
      </Button>
    </form>
  );
}

/** The organisation's brands (P1-01): switch, add, rename, archive and restore. */
export function BrandsPage() {
  const { t } = useTranslation();
  const { status, organization, allBrands } = useWorkspace();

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

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      {allBrands.length === 0 ? (
        <EmptyState title={t('brands.empty.title')} description={t('brands.empty.body')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {allBrands.map((brand) => (
            <BrandRow key={brand.id} brand={brand} orgId={organization.id} />
          ))}
        </ul>
      )}
      {roleAtLeast(organization.role, 'editor') ? <AddBrand orgId={organization.id} /> : null}
    </div>
  );
}
