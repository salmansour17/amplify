import { BRAND_KIT_LIMITS, HEX_COLOR } from '@amplify/shared';
import type { BrandKit, Competitor } from '@amplify/shared';
import { Button, ErrorState, TextField, cx, focusRing } from '@amplify/ui';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useBrandContext, useBrandKit } from '../api/queries.ts';

/** Lists are edited as one item per line. */
const toLines = (items: readonly string[]) => items.join('\n');
const fromLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const AREA = cx(
  'min-h-24 w-full rounded-md border border-line bg-ground px-3 py-2 text-base text-ink hover:border-muted',
  focusRing,
);

function Area({
  label,
  hint,
  value,
  onChange,
  readOnly = false,
  dir,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  dir?: 'ltr' | 'rtl' | 'auto';
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea
        id={id}
        className={AREA}
        value={value}
        readOnly={readOnly}
        dir={dir}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(event) => onChange?.(event.target.value)}
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** The form keeps lists as text while editing, so a half-typed line is not lost. */
interface Draft {
  voice: string;
  voiceDo: string;
  voiceDont: string;
  bannedPhrases: string;
  rules: string;
  hashtagLimit: string;
  colors: string;
  fonts: string;
  imageStyle: string;
  competitors: { name: string; website: string; notes: string }[];
}

const toDraft = (kit: BrandKit): Draft => ({
  voice: kit.voice ?? '',
  voiceDo: toLines(kit.voiceDo),
  voiceDont: toLines(kit.voiceDont),
  bannedPhrases: toLines(kit.bannedPhrases),
  rules: toLines(kit.rules),
  hashtagLimit: kit.hashtagLimit === null ? '' : String(kit.hashtagLimit),
  colors: toLines(kit.colors),
  fonts: toLines(kit.fonts),
  imageStyle: kit.imageStyle ?? '',
  competitors: kit.competitors.map((c) => ({
    name: c.name,
    website: c.website ?? '',
    notes: c.notes ?? '',
  })),
});

/** The draft as the API takes it, or the first field that needs fixing. */
function toKit(
  draft: Draft,
): { kit: BrandKit } | { problem: 'hashtags' | 'colors' | 'competitors' } {
  const limit = draft.hashtagLimit.trim();
  const hashtagLimit = limit === '' ? null : Number(limit);
  if (
    hashtagLimit !== null &&
    (!Number.isInteger(hashtagLimit) ||
      hashtagLimit < 0 ||
      hashtagLimit > BRAND_KIT_LIMITS.hashtagLimit)
  ) {
    return { problem: 'hashtags' };
  }
  const colors = fromLines(draft.colors);
  if (colors.some((color) => !HEX_COLOR.test(color)) || colors.length > BRAND_KIT_LIMITS.colors) {
    return { problem: 'colors' };
  }
  const rows = draft.competitors.filter((c) => c.name.trim() || c.website.trim() || c.notes.trim());
  if (rows.some((c) => !c.name.trim())) return { problem: 'competitors' };
  const competitors: Competitor[] = rows.map((c) => ({
    name: c.name.trim(),
    website: c.website.trim() || null,
    notes: c.notes.trim() || null,
  }));
  return {
    kit: {
      voice: draft.voice.trim() || null,
      voiceDo: fromLines(draft.voiceDo),
      voiceDont: fromLines(draft.voiceDont),
      bannedPhrases: fromLines(draft.bannedPhrases),
      rules: fromLines(draft.rules),
      hashtagLimit,
      colors,
      fonts: fromLines(draft.fonts),
      imageStyle: draft.imageStyle.trim() || null,
      competitors,
    },
  };
}

function KitForm({
  initial,
  canEdit,
  saving,
  failed,
  saved,
  onSave,
}: {
  initial: BrandKit;
  canEdit: boolean;
  saving: boolean;
  failed: boolean;
  saved: boolean;
  onSave: (kit: BrandKit) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [problem, setProblem] = useState<string | null>(null);
  const set = (change: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...change }));
  };
  const swatches = fromLines(draft.colors).filter((color) => HEX_COLOR.test(color));

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        const result = toKit(draft);
        if ('problem' in result) {
          setProblem(result.problem);
          return;
        }
        setProblem(null);
        onSave(result.kit);
      }}
    >
      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-lg font-semibold">{t('kit.voiceTitle')}</legend>
        <Area
          label={t('kit.voice')}
          hint={t('kit.voiceHint')}
          value={draft.voice}
          onChange={(voice) => {
            set({ voice });
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Area
            label={t('kit.voiceDo')}
            hint={t('kit.onePerLine')}
            value={draft.voiceDo}
            onChange={(voiceDo) => {
              set({ voiceDo });
            }}
          />
          <Area
            label={t('kit.voiceDont')}
            hint={t('kit.onePerLine')}
            value={draft.voiceDont}
            onChange={(voiceDont) => {
              set({ voiceDont });
            }}
          />
        </div>
      </fieldset>

      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-lg font-semibold">
          {t('kit.guardrailsTitle')}
        </legend>
        <Area
          label={t('kit.bannedPhrases')}
          hint={t('kit.bannedPhrasesHint')}
          value={draft.bannedPhrases}
          onChange={(bannedPhrases) => {
            set({ bannedPhrases });
          }}
        />
        <Area
          label={t('kit.rules')}
          hint={t('kit.rulesHint')}
          value={draft.rules}
          onChange={(rules) => {
            set({ rules });
          }}
        />
        <TextField
          label={t('kit.hashtagLimit')}
          hint={t('kit.hashtagLimitHint')}
          inputMode="numeric"
          className="max-w-48"
          value={draft.hashtagLimit}
          onChange={(event) => {
            set({ hashtagLimit: event.target.value });
          }}
          {...(problem === 'hashtags' ? { error: t('kit.problems.hashtags') } : {})}
        />
      </fieldset>

      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-lg font-semibold">{t('kit.visualTitle')}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Area
              label={t('kit.colors')}
              hint={t('kit.colorsHint')}
              value={draft.colors}
              dir="ltr"
              onChange={(colors) => {
                set({ colors });
              }}
            />
            {problem === 'colors' ? (
              <p role="alert" className="text-sm font-medium text-ink">
                {t('kit.problems.colors')}
              </p>
            ) : null}
            {swatches.length > 0 ? (
              <ul className="flex flex-wrap gap-2" aria-label={t('kit.colors')}>
                {swatches.map((color) => (
                  <li key={color} className="flex items-center gap-1.5 text-sm" dir="ltr">
                    <span
                      className="size-5 rounded-sm border border-line"
                      style={{ backgroundColor: color }}
                    />
                    {color.toUpperCase()}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <Area
            label={t('kit.fonts')}
            hint={t('kit.onePerLine')}
            value={draft.fonts}
            onChange={(fonts) => {
              set({ fonts });
            }}
          />
        </div>
        <Area
          label={t('kit.imageStyle')}
          hint={t('kit.imageStyleHint')}
          value={draft.imageStyle}
          onChange={(imageStyle) => {
            set({ imageStyle });
          }}
        />
      </fieldset>

      <fieldset disabled={!canEdit} className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-lg font-semibold">
          {t('kit.competitorsTitle')}
        </legend>
        {draft.competitors.length === 0 ? (
          <p className="text-sm text-muted">{t('kit.noCompetitors')}</p>
        ) : null}
        {draft.competitors.map((competitor, index) => {
          const change = (field: Partial<Draft['competitors'][number]>) => {
            set({
              competitors: draft.competitors.map((c, i) => (i === index ? { ...c, ...field } : c)),
            });
          };
          return (
            <div
              key={index}
              className="grid gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1fr_auto]"
            >
              <TextField
                label={t('kit.competitorName', { number: index + 1 })}
                value={competitor.name}
                maxLength={120}
                onChange={(event) => {
                  change({ name: event.target.value });
                }}
                {...(problem === 'competitors' && !competitor.name.trim()
                  ? { error: t('kit.problems.competitors') }
                  : {})}
              />
              <TextField
                label={t('kit.competitorWebsite')}
                type="url"
                dir="ltr"
                value={competitor.website}
                onChange={(event) => {
                  change({ website: event.target.value });
                }}
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="self-end"
                onClick={() => {
                  set({ competitors: draft.competitors.filter((_, i) => i !== index) });
                }}
              >
                {t('kit.removeCompetitor')}
              </Button>
              <TextField
                label={t('kit.competitorNotes')}
                className="sm:col-span-3"
                value={competitor.notes}
                maxLength={BRAND_KIT_LIMITS.competitorNotes}
                onChange={(event) => {
                  change({ notes: event.target.value });
                }}
              />
            </div>
          );
        })}
        {canEdit && draft.competitors.length < BRAND_KIT_LIMITS.competitors ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="self-start"
            onClick={() => {
              set({ competitors: [...draft.competitors, { name: '', website: '', notes: '' }] });
            }}
          >
            {t('kit.addCompetitor')}
          </Button>
        ) : null}
      </fieldset>

      {failed ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('kit.failed')}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="text-sm font-medium text-ink">
          {t('kit.saved')}
        </p>
      ) : null}
      {canEdit ? (
        <Button type="submit" variant="primary" disabled={saving} className="self-start">
          {t('kit.save')}
        </Button>
      ) : null}
    </form>
  );
}

/** The voice guide, guardrails, visual identity and competitors (P1-04). */
export function BrandKitSection({
  orgId,
  brandId,
  canEdit,
}: {
  orgId: string;
  brandId: string;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const { kit, save } = useBrandKit(orgId, brandId);

  if (kit.isError) {
    return <ErrorState title={t('kit.loadFailed.title')} description={t('kit.loadFailed.body')} />;
  }
  if (!kit.data) return null;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">{t('kit.intro')}</p>
      <KitForm
        key={brandId}
        initial={kit.data}
        canEdit={canEdit}
        saving={save.isPending}
        failed={save.isError}
        saved={save.isSuccess}
        onSave={(value) => {
          save.mutate(value);
        }}
      />
    </div>
  );
}

/** Exactly the text every agent reads about the brand, so the team can check it. */
export function AgentViewSection({ orgId, brandId }: { orgId: string; brandId: string }) {
  const { t } = useTranslation();
  const context = useBrandContext(orgId, brandId);

  if (context.isError) {
    return <ErrorState title={t('kit.loadFailed.title')} description={t('kit.loadFailed.body')} />;
  }
  return (
    <section aria-labelledby="agent-view" className="flex flex-col gap-3">
      <h2 id="agent-view" className="font-display text-lg font-semibold">
        {t('kit.agentViewTitle')}
      </h2>
      <p className="text-sm text-muted">{t('kit.agentViewIntro')}</p>
      {context.data ? (
        <pre
          dir="auto"
          className="overflow-x-auto rounded-lg border border-line bg-surface p-4 text-sm whitespace-pre-wrap"
        >
          {context.data.text}
        </pre>
      ) : null}
    </section>
  );
}
