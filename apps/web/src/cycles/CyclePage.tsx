import { Badge, Button, ErrorState, cx, focusRing } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContentPost, CycleView } from '../api/queries.ts';
import { roleAtLeast, useCycle } from '../api/queries.ts';
import { NeedsBrand, formatDay, formatTime } from '../workspace/NeedsBrand.tsx';
import { STATE_TONES } from './CyclesPage.tsx';

const CARD = 'rounded-lg border border-line bg-ground p-4';
const STEPS = ['awaiting_idea_approval', 'awaiting_draft_approval', 'scheduled'] as const;

function Steps({ state }: { state: CycleView['state'] }) {
  const { t } = useTranslation();
  const current = STEPS.indexOf(state);
  return (
    <ol className="flex flex-wrap gap-2" aria-label={t('cycles.steps.label')}>
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? 'step' : undefined}
          className={cx(
            'rounded-full border px-3 py-1 text-sm',
            index === current
              ? 'border-ink bg-ink font-semibold text-ground'
              : index < current
                ? 'border-line text-ink'
                : 'border-line text-muted',
          )}
        >
          {t(`cycles.steps.${step}`)}
        </li>
      ))}
    </ol>
  );
}

function Ideas({
  cycle,
  orgId,
  brandId,
  canEdit,
  canApprove,
}: {
  cycle: CycleView;
  orgId: string;
  brandId: string;
  canEdit: boolean;
  canApprove: boolean;
}) {
  const { t } = useTranslation();
  const { rewrite, approveIdeas } = useCycle(orgId, brandId, cycle.id);
  const [chosen, setChosen] = useState(
    () => new Set(cycle.ideas.filter((idea) => idea.selected).map((idea) => idea.id)),
  );
  const ids = cycle.ideas.map((idea) => idea.id).join();
  const [shownFor, setShownFor] = useState(ids);
  if (shownFor !== ids) {
    setShownFor(ids);
    setChosen(new Set(cycle.ideas.filter((idea) => idea.selected).map((idea) => idea.id)));
  }
  const busy = rewrite.isPending || approveIdeas.isPending;

  return (
    <section aria-labelledby="ideas" className="flex flex-col gap-4">
      <h2 id="ideas" className="font-display text-lg font-semibold">
        {t('cycles.ideas.title')}
      </h2>
      <p className="text-sm text-muted">{t('cycles.ideas.intro')}</p>
      <ul className="flex flex-col gap-3">
        {cycle.ideas.map(({ id, idea, review }) => (
          <li key={id} className={cx(CARD, 'flex gap-3')}>
            <input
              type="checkbox"
              aria-label={t('cycles.ideas.choose', { title: idea.title })}
              className={cx('mt-1 size-4 shrink-0 accent-ink', focusRing)}
              checked={chosen.has(id)}
              disabled={!canApprove || busy}
              onChange={(event) => {
                const next = new Set(chosen);
                if (event.target.checked) next.add(id);
                else next.delete(id);
                setChosen(next);
              }}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 dir="auto" className="min-w-0 flex-1 font-semibold">
                  {idea.title}
                </h3>
                {review.recommended ? (
                  <Badge tone="success">{t('cycles.ideas.recommended')}</Badge>
                ) : null}
                <Badge tone="brand">{t('cycles.ideas.score', { score: review.score })}</Badge>
              </div>
              <p dir="auto" className="text-sm">
                {idea.angle}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Badge>{idea.audience}</Badge>
                <Badge>{idea.pillar}</Badge>
                <Badge>{t(`audiences.platformNames.${idea.platform}`)}</Badge>
                <Badge>{t(`cycles.formats.${idea.format}`)}</Badge>
              </div>
              <p className="text-sm text-muted">
                <span className="font-semibold">{t('cycles.ideas.strengths')}</span>{' '}
                {review.strengths}
              </p>
              {review.risks ? (
                <p className="text-sm text-muted">
                  <span className="font-semibold">{t('cycles.ideas.risks')}</span> {review.risks}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {approveIdeas.isPending ? (
        <p role="status" className={cx(CARD, 'font-medium')}>
          {t('cycles.drafts.writing')}
        </p>
      ) : null}
      {rewrite.isPending ? (
        <p role="status" className={cx(CARD, 'font-medium')}>
          {t('cycles.ideas.rewriting')}
        </p>
      ) : null}
      {rewrite.isError || approveIdeas.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('cycles.failed')}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {canApprove ? (
          <Button
            variant="primary"
            disabled={busy || chosen.size === 0}
            onClick={() => {
              approveIdeas.mutate([...chosen]);
            }}
          >
            {t('cycles.ideas.approve', { count: chosen.size })}
          </Button>
        ) : null}
        {canEdit ? (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              rewrite.mutate();
            }}
          >
            {t('cycles.ideas.rewrite')}
          </Button>
        ) : null}
      </div>
    </section>
  );
}

function Post({
  post,
  canEdit,
  onSave,
  saving,
}: {
  post: ContentPost;
  canEdit: boolean;
  onSave?: (caption: string) => void;
  saving?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [caption, setCaption] = useState(post.caption);
  const fieldId = useId();
  return (
    <li className={cx(CARD, 'flex flex-col gap-3')}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand">{t(`audiences.platformNames.${post.platform}`)}</Badge>
        <Badge>{t(`cycles.formats.${post.format}`)}</Badge>
        {post.scheduledFor ? (
          <span className="text-sm font-semibold">
            {formatDay(post.scheduledFor, i18n.language, true)}
            {t('audiences.listSeparator')}
            {formatTime(post.scheduledFor, i18n.language)}
          </span>
        ) : null}
      </div>
      {editing && onSave ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(caption);
            setEditing(false);
          }}
        >
          <label htmlFor={fieldId} className="text-sm font-medium">
            {t('cycles.drafts.caption')}
          </label>
          <textarea
            id={fieldId}
            className={cx(
              'min-h-32 w-full rounded-md border border-line bg-ground px-3 py-2 text-base',
              focusRing,
            )}
            value={caption}
            onChange={(event) => {
              setCaption(event.target.value);
            }}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="primary" disabled={saving || !caption.trim()}>
              {t('cycles.drafts.save')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setCaption(post.caption);
              }}
            >
              {t('cycles.drafts.cancel')}
            </Button>
          </div>
        </form>
      ) : (
        <p dir="auto" className="whitespace-pre-line">
          {post.caption}
        </p>
      )}
      {post.slides.length > 0 ? (
        <ol className="flex flex-wrap gap-2" aria-label={t('cycles.drafts.slides')}>
          {post.slides.map((slide, index) => (
            <li
              key={index}
              className="flex aspect-square w-32 items-center justify-center rounded-md bg-surface p-2 text-center text-sm font-semibold"
            >
              {slide}
            </li>
          ))}
        </ol>
      ) : null}
      {post.hashtags.length > 0 ? (
        <p className="text-sm text-muted" dir="auto">
          {post.hashtags.join(' ')}
        </p>
      ) : null}
      {post.findings.length > 0 ? (
        <ul role="alert" className="list-disc ps-5 text-sm font-medium text-warning-strong">
          {post.findings.map((finding, index) => (
            <li key={index}>
              {t(`cycles.findings.${finding.rule}`)} <bdi>{finding.detail}</bdi>
            </li>
          ))}
        </ul>
      ) : null}
      {post.dataRequests.length > 0 ? (
        <div className="rounded-md bg-surface p-3 text-sm">
          <p className="font-semibold">{t('cycles.drafts.dataRequests')}</p>
          <ul className="list-disc ps-5">
            {post.dataRequests.map((request) => (
              <li key={request}>{request}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {canEdit && onSave && !editing ? (
        <Button
          size="sm"
          variant="secondary"
          className="self-start"
          onClick={() => {
            setEditing(true);
          }}
        >
          {t('cycles.drafts.edit')}
        </Button>
      ) : null}
    </li>
  );
}

function Drafts({
  cycle,
  orgId,
  brandId,
  canEdit,
  canApprove,
}: {
  cycle: CycleView;
  orgId: string;
  brandId: string;
  canEdit: boolean;
  canApprove: boolean;
}) {
  const { t } = useTranslation();
  const { edit, approveDrafts } = useCycle(orgId, brandId, cycle.id);
  return (
    <section aria-labelledby="drafts" className="flex flex-col gap-4">
      <h2 id="drafts" className="font-display text-lg font-semibold">
        {t('cycles.drafts.title')}
      </h2>
      <p className="text-sm text-muted">{t('cycles.drafts.intro')}</p>
      <ul className="flex flex-col gap-3">
        {cycle.content.map((post) => (
          <Post
            key={post.id}
            post={post}
            canEdit={canEdit}
            saving={edit.isPending}
            onSave={(caption) => {
              edit.mutate({ id: post.id, caption });
            }}
          />
        ))}
      </ul>
      {edit.isError || approveDrafts.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('cycles.failed')}
        </p>
      ) : null}
      {canApprove ? (
        <Button
          variant="primary"
          className="self-start"
          disabled={approveDrafts.isPending}
          onClick={() => {
            approveDrafts.mutate();
          }}
        >
          {t('cycles.drafts.approve', { count: cycle.content.length })}
        </Button>
      ) : null}
    </section>
  );
}

function Cycle({
  orgId,
  brandId,
  cycleId,
  role,
}: {
  orgId: string;
  brandId: string;
  cycleId: string;
  role: Parameters<typeof roleAtLeast>[0];
}) {
  const { t, i18n } = useTranslation();
  const { cycle } = useCycle(orgId, brandId, cycleId);
  if (cycle.isError) {
    return (
      <ErrorState title={t('cycles.loadFailed.title')} description={t('cycles.loadFailed.body')} />
    );
  }
  if (!cycle.data) return null;
  const data = cycle.data;
  const canEdit = roleAtLeast(role, 'editor');
  const canApprove = roleAtLeast(role, 'admin');

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/cycles"
        className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        {t('cycles.back')}
      </Link>
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="font-display min-w-0 flex-1 text-2xl font-semibold">
          {t('cycles.weekOf', { date: formatDay(data.weekStart, i18n.language) })}
        </h2>
        <Badge tone={STATE_TONES[data.state]}>{t(`cycles.states.${data.state}`)}</Badge>
        {data.source === 'demo' ? <Badge>{t('cycles.demoSource')}</Badge> : null}
      </header>
      <Steps state={data.state} />
      {data.state === 'awaiting_idea_approval' ? (
        <Ideas
          cycle={data}
          orgId={orgId}
          brandId={brandId}
          canEdit={canEdit}
          canApprove={canApprove}
        />
      ) : data.state === 'awaiting_draft_approval' ? (
        <Drafts
          cycle={data}
          orgId={orgId}
          brandId={brandId}
          canEdit={canEdit}
          canApprove={canApprove}
        />
      ) : (
        <section aria-labelledby="scheduled" className="flex flex-col gap-4">
          <h2 id="scheduled" className="font-display text-lg font-semibold">
            {t('cycles.scheduled.title')}
          </h2>
          <p className="text-sm text-muted">
            {t('cycles.scheduled.intro')}{' '}
            <Link
              to="/calendar"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              {t('cycles.scheduled.toCalendar')}
            </Link>
          </p>
          <ul className="flex flex-col gap-3">
            {data.content.map((post) => (
              <Post key={post.id} post={post} canEdit={false} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** One weekly cycle: gate 1 (ideas), gate 2 (drafts), then what was scheduled. */
export function CyclePage({ cycleId }: { cycleId: string }) {
  return (
    <div className="mx-auto max-w-3xl">
      <NeedsBrand>
        {({ organization, brand }) => (
          <Cycle
            orgId={organization.id}
            brandId={brand.id}
            cycleId={cycleId}
            role={organization.role}
          />
        )}
      </NeedsBrand>
    </div>
  );
}
