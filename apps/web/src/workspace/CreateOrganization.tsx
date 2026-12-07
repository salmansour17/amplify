import { Button, Select, TextField } from '@amplify/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreateOrganization } from '../api/queries.ts';

/** For someone who belongs to no organisation yet: make one and become its owner. */
export function CreateOrganization() {
  const { t, i18n } = useTranslation();
  const create = useCreateOrganization();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'business' | 'agency'>('business');
  const [error, setError] = useState<string | undefined>();

  return (
    <form
      className="mx-auto flex max-w-md flex-col gap-4 rounded-lg border border-line bg-ground p-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) {
          setError(t('workspace.create.nameRequired'));
          return;
        }
        setError(undefined);
        create.mutate({
          name: name.trim(),
          kind,
          locale: i18n.language === 'en' ? 'en' : 'ar',
        });
      }}
    >
      <h2 className="font-display text-lg font-semibold">{t('workspace.create.title')}</h2>
      <p className="text-sm text-muted">{t('workspace.create.body')}</p>
      <TextField
        label={t('workspace.create.name')}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
        maxLength={120}
        {...(error ? { error } : {})}
      />
      <Select
        label={t('workspace.create.kind')}
        value={kind}
        onValueChange={(value) => {
          setKind(value === 'agency' ? 'agency' : 'business');
        }}
        options={[
          { value: 'business', label: t('workspace.create.business') },
          { value: 'agency', label: t('workspace.create.agency') },
        ]}
      />
      {create.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('workspace.create.failed')}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={create.isPending}>
        {t('workspace.create.submit')}
      </Button>
    </form>
  );
}
