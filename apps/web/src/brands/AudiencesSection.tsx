import { DIALECTS, MAX_EXAMPLE_POSTS, PLATFORMS, REGISTERS, dialectFits } from '@amplify/shared';
import type { AudienceLanguage, Dialect, Register } from '@amplify/shared';
import { Badge, Button, ErrorState, Select, TextField, cx, focusRing } from '@amplify/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Audience, AudienceInput } from '../api/queries.ts';
import { useAudienceMutations, useAudiences } from '../api/queries.ts';

const LANGUAGES = Object.keys(DIALECTS) as AudienceLanguage[];

const EMPTY: AudienceInput = {
  name: '',
  language: 'ar',
  dialect: 'ar-JO',
  register: 'neutral',
  platforms: [],
  toneNotes: '',
  examplePosts: [],
};

const fromAudience = (audience: Audience): AudienceInput => ({
  name: audience.name,
  language: audience.language,
  dialect: audience.dialect,
  register: audience.register,
  platforms: audience.platforms,
  toneNotes: audience.toneNotes ?? '',
  examplePosts: audience.examplePosts,
});

const TEXTAREA = cx(
  'min-h-24 w-full rounded-md border border-line bg-ground px-3 py-2 text-base text-ink hover:border-muted',
  focusRing,
);

function TextArea({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea
        id={id}
        className={TEXTAREA}
        value={value}
        maxLength={2200}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The add and edit form. Language and dialect are required and always fit each other: choosing a
 * language picks its first dialect, so the form can never hold a dialect of another language.
 */
function AudienceForm({
  initial,
  submitLabel,
  pending,
  failed,
  onSubmit,
  onCancel,
}: {
  initial: AudienceInput;
  submitLabel: string;
  pending: boolean;
  failed: boolean;
  onSubmit: (input: AudienceInput, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState(initial);
  const [missing, setMissing] = useState(false);
  const set = (change: Partial<AudienceInput>) => {
    setForm((current) => ({ ...current, ...change }));
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!form.name.trim() || !dialectFits(form.language, form.dialect)) {
          setMissing(true);
          return;
        }
        setMissing(false);
        onSubmit(
          {
            ...form,
            name: form.name.trim(),
            toneNotes: form.toneNotes.trim(),
            examplePosts: form.examplePosts.map((post) => post.trim()).filter(Boolean),
          },
          () => {
            setForm(EMPTY);
          },
        );
      }}
    >
      <TextField
        label={t('audiences.name')}
        hint={t('audiences.nameHint')}
        value={form.name}
        maxLength={120}
        onChange={(event) => {
          set({ name: event.target.value });
        }}
        {...(missing && !form.name.trim() ? { error: t('audiences.required') } : {})}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          label={t('audiences.language')}
          value={form.language}
          required
          options={LANGUAGES.map((language) => ({
            value: language,
            label: t(`audiences.languages.${language}`),
          }))}
          onValueChange={(value) => {
            const language = value as AudienceLanguage;
            set({ language, dialect: DIALECTS[language][0] });
          }}
        />
        <Select
          label={t('audiences.dialect')}
          value={form.dialect}
          required
          options={DIALECTS[form.language].map((dialect) => ({
            value: dialect,
            label: t(`audiences.dialects.${dialect}`),
          }))}
          onValueChange={(value) => {
            set({ dialect: value as Dialect });
          }}
          {...(missing && !dialectFits(form.language, form.dialect)
            ? { error: t('audiences.required') }
            : {})}
        />
        <Select
          label={t('audiences.register')}
          value={form.register}
          options={REGISTERS.map((register) => ({
            value: register,
            label: t(`audiences.registers.${register}`),
          }))}
          onValueChange={(value) => {
            set({ register: value as Register });
          }}
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium text-ink">{t('audiences.platforms')}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {PLATFORMS.map((platform) => (
            <label key={platform} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className={cx('size-4 accent-ink', focusRing)}
                checked={form.platforms.includes(platform)}
                onChange={(event) => {
                  const others = form.platforms.filter((p) => p !== platform);
                  set({ platforms: event.target.checked ? [...others, platform] : others });
                }}
              />
              {t(`audiences.platformNames.${platform}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea
        label={t('audiences.toneNotes')}
        hint={t('audiences.toneNotesHint')}
        value={form.toneNotes}
        onChange={(toneNotes) => {
          set({ toneNotes });
        }}
      />
      <div className="flex flex-col gap-3">
        {form.examplePosts.map((post, index) => (
          <div key={index} className="flex flex-col gap-1">
            <TextArea
              label={t('audiences.examplePost', { number: index + 1 })}
              value={post}
              onChange={(value) => {
                set({
                  examplePosts: form.examplePosts.map((old, i) => (i === index ? value : old)),
                });
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="self-start"
              onClick={() => {
                set({ examplePosts: form.examplePosts.filter((_, i) => i !== index) });
              }}
            >
              {t('audiences.removeExample')}
            </Button>
          </div>
        ))}
        {form.examplePosts.length < MAX_EXAMPLE_POSTS ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="self-start"
            onClick={() => {
              set({ examplePosts: [...form.examplePosts, ''] });
            }}
          >
            {t('audiences.addExample')}
          </Button>
        ) : null}
      </div>
      {failed ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('audiences.failed')}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={pending}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t('audiences.cancel')}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function AudienceCard({
  audience,
  orgId,
  brandId,
  canEdit,
}: {
  audience: Audience;
  orgId: string;
  brandId: string;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const { update, archive, restore } = useAudienceMutations(orgId, brandId);
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <li className="rounded-lg border border-line bg-ground p-4">
        <AudienceForm
          initial={fromAudience(audience)}
          submitLabel={t('audiences.save')}
          pending={update.isPending}
          failed={update.isError}
          onSubmit={(input) => {
            update.mutate(
              { id: audience.id, ...input },
              {
                onSuccess: () => {
                  setEditing(false);
                },
              },
            );
          }}
          onCancel={() => {
            setEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-line bg-ground p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate font-semibold">{audience.name}</h3>
        <Badge tone="brand">{t(`audiences.dialects.${audience.dialect}`)}</Badge>
        <Badge>{t(`audiences.registers.${audience.register}`)}</Badge>
        {audience.archived ? <Badge>{t('audiences.archived')}</Badge> : null}
      </div>
      {audience.platforms.length > 0 ? (
        <p className="text-sm text-muted">
          {audience.platforms
            .map((p) => t(`audiences.platformNames.${p}`))
            .join(t('audiences.listSeparator'))}
        </p>
      ) : null}
      {audience.toneNotes ? <p className="text-sm">{audience.toneNotes}</p> : null}
      {audience.examplePosts.length > 0 ? (
        <p className="text-sm text-muted">
          {t('audiences.examplesCount', { count: audience.examplePosts.length })}
        </p>
      ) : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          {audience.archived ? null : (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setEditing(true);
              }}
            >
              {t('audiences.edit')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            disabled={archive.isPending || restore.isPending}
            onClick={() => {
              if (audience.archived) restore.mutate(audience.id);
              else archive.mutate(audience.id);
            }}
          >
            {audience.archived ? t('audiences.restore') : t('audiences.archive')}
          </Button>
        </div>
      ) : null}
      {archive.isError || restore.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('audiences.failed')}
        </p>
      ) : null}
    </li>
  );
}

/** A brand's audiences (P1-03): each with its own language, dialect and register. */
export function AudiencesSection({
  orgId,
  brandId,
  canEdit,
}: {
  orgId: string;
  brandId: string;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const audiences = useAudiences(orgId, brandId);
  const { create } = useAudienceMutations(orgId, brandId);

  if (audiences.isError) {
    return (
      <ErrorState
        title={t('audiences.loadFailed.title')}
        description={t('audiences.loadFailed.body')}
      />
    );
  }
  const all = audiences.data ?? [];
  const active = all.filter((audience) => !audience.archived);
  const archived = all.filter((audience) => audience.archived);
  const card = (audience: Audience) => (
    <AudienceCard
      key={audience.id}
      audience={audience}
      orgId={orgId}
      brandId={brandId}
      canEdit={canEdit}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="audiences" className="flex flex-col gap-3">
        <h2 id="audiences" className="font-display text-lg font-semibold">
          {t('audiences.title')}
        </h2>
        <p className="text-sm text-muted">{t('audiences.intro')}</p>
        {audiences.isSuccess && active.length === 0 ? (
          <p className="text-sm text-muted">{t('audiences.empty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">{active.map(card)}</ul>
        )}
      </section>
      {archived.length > 0 ? (
        <section aria-labelledby="archived-audiences" className="flex flex-col gap-3">
          <h2 id="archived-audiences" className="font-display text-base font-semibold">
            {t('audiences.archivedTitle')}
          </h2>
          <ul className="flex flex-col gap-3">{archived.map(card)}</ul>
        </section>
      ) : null}
      {canEdit ? (
        <section
          aria-labelledby="add-audience"
          className="flex flex-col gap-3 rounded-lg border border-line bg-ground p-4"
        >
          <h2 id="add-audience" className="font-display text-lg font-semibold">
            {t('audiences.add')}
          </h2>
          <AudienceForm
            initial={EMPTY}
            submitLabel={t('audiences.addSubmit')}
            pending={create.isPending}
            failed={create.isError}
            onSubmit={(input, reset) => {
              create.mutate(input, { onSuccess: reset });
            }}
          />
        </section>
      ) : null}
    </div>
  );
}
