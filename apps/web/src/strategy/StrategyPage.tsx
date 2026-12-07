import type { StrategyPlan } from '@amplify/shared';
import { Badge, Button, EmptyState, ErrorState, TextField, cx, focusRing } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PlanView } from '../api/queries.ts';
import { roleAtLeast, usePlan } from '../api/queries.ts';
import { useWorkspace } from '../workspace/Workspace.tsx';

/** "December 2026" in the interface language. */
function monthName(month: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));
}

function dayName(date: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="font-display text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

const CARD = 'rounded-lg border border-line bg-ground p-4';
const TEXTAREA = cx(
  'min-h-24 w-full rounded-md border border-line bg-ground px-3 py-2 text-base text-ink hover:border-muted',
  focusRing,
);

/** Edits the parts people change most: the summary and the goals. The rest is rewritten by asking again. */
function PlanEditor({
  plan,
  pending,
  onSave,
  onCancel,
}: {
  plan: StrategyPlan;
  pending: boolean;
  onSave: (plan: StrategyPlan) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(plan);
  const summaryId = useId();
  return (
    <form
      className={cx(CARD, 'flex flex-col gap-4')}
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor={summaryId} className="text-sm font-medium">
          {t('strategy.summary')}
        </label>
        <textarea
          id={summaryId}
          className={TEXTAREA}
          value={draft.summary}
          maxLength={1200}
          onChange={(event) => {
            setDraft({ ...draft, summary: event.target.value });
          }}
        />
      </div>
      {draft.goals.map((goal, index) => {
        const set = (change: Partial<typeof goal>) => {
          setDraft({
            ...draft,
            goals: draft.goals.map((old, i) => (i === index ? { ...old, ...change } : old)),
          });
        };
        return (
          <fieldset key={index} className="grid gap-3 sm:grid-cols-3">
            <legend className="mb-1.5 text-sm font-medium">
              {t('strategy.goalNumber', { number: index + 1 })}
            </legend>
            <TextField
              label={t('strategy.goal')}
              value={goal.goal}
              onChange={(event) => {
                set({ goal: event.target.value });
              }}
            />
            <TextField
              label={t('strategy.kpi')}
              value={goal.kpi}
              onChange={(event) => {
                set({ kpi: event.target.value });
              }}
            />
            <TextField
              label={t('strategy.target')}
              hint={t('strategy.targetHint')}
              value={goal.target ?? ''}
              onChange={(event) => {
                set({ target: event.target.value.trim() ? event.target.value : null });
              }}
            />
          </fieldset>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={pending}>
          {t('strategy.save')}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t('strategy.cancel')}
        </Button>
      </div>
    </form>
  );
}

function PlanBody({ view }: { view: PlanView }) {
  const { t, i18n } = useTranslation();
  const { plan, findings } = view;
  return (
    <div className="flex flex-col gap-8">
      {findings.length > 0 ? (
        <div role="alert" className={cx(CARD, 'border-warning-strong flex flex-col gap-2')}>
          <h2 className="font-semibold">{t('strategy.findings.title')}</h2>
          <ul className="list-disc ps-5 text-sm">
            {findings.map((finding, index) => (
              <li key={index}>
                {t(`strategy.findings.${finding.rule}`)} <bdi>{finding.detail}</bdi>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted">{t('strategy.passed')}</p>
      )}

      <p className="text-base leading-relaxed">{plan.summary}</p>

      <Section title={t('strategy.goals')}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {plan.goals.map((goal, index) => (
            <li key={index} className={cx(CARD, 'flex flex-col gap-1')}>
              <p className="font-semibold">{goal.goal}</p>
              <p className="text-sm text-muted">
                {t('strategy.measuredBy')} {goal.kpi}
              </p>
              {goal.target ? (
                <Badge tone="brand" className="self-start">
                  <bdi>{goal.target}</bdi>
                </Badge>
              ) : (
                <Badge tone="attention" className="self-start">
                  {t('strategy.waitingForFigure')}
                </Badge>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('strategy.pillars')}>
        <ul className="grid gap-3 sm:grid-cols-2">
          {plan.pillars.map((pillar, index) => (
            <li key={index} className={cx(CARD, 'flex flex-col gap-2')}>
              <p className="font-semibold">{pillar.name}</p>
              <p className="text-sm">{pillar.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {pillar.audiences.map((audience) => (
                  <Badge key={audience}>{audience}</Badge>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('strategy.channels')}>
        <ul className="flex flex-col gap-2">
          {plan.channels.map((channel) => (
            <li key={channel.platform} className={cx(CARD, 'flex flex-wrap items-center gap-3')}>
              <span className="min-w-28 font-semibold">
                {t(`audiences.platformNames.${channel.platform}`)}
              </span>
              <span className="flex-1 text-sm">{channel.role}</span>
              <Badge>{t('strategy.perWeek', { count: channel.postsPerWeek })}</Badge>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('strategy.keyDates')}>
        {plan.keyDates.length === 0 ? (
          <p className="text-sm text-muted">{t('strategy.noKeyDates')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {plan.keyDates.map((day, index) => (
              <li key={index} className={cx(CARD, 'flex flex-col gap-1')}>
                <p>
                  <span className="font-semibold">{dayName(day.date, i18n.language)}</span>
                  {t('audiences.listSeparator')}
                  {day.name}
                </p>
                <p className="text-sm">{day.angle}</p>
                {day.source ? (
                  <a
                    href={day.source}
                    target="_blank"
                    rel="noreferrer"
                    className="self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {t('strategy.source')}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {plan.dataRequests.length > 0 ? (
        <Section title={t('strategy.dataRequests')}>
          <p className="text-sm text-muted">{t('strategy.dataRequestsIntro')}</p>
          <ul className="flex flex-col gap-2">
            {plan.dataRequests.map((request, index) => (
              <li key={index} className={cx(CARD, 'text-sm')}>
                {request}
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

/** The strategy screen (P1-10): next month's plan for the current brand, to write, edit and approve. */
export function StrategyPage() {
  const { t, i18n } = useTranslation();
  const { status, organization, brand } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const plans = usePlan(organization?.id ?? '', brand?.id ?? '');

  if (status === 'error' || plans.query.isError) {
    return (
      <ErrorState
        title={t('strategy.loadFailed.title')}
        description={t('strategy.loadFailed.body')}
        className="mx-auto max-w-3xl"
      />
    );
  }
  if (!organization) return null;
  if (!brand) {
    return (
      <EmptyState
        title={t('brands.empty.title')}
        description={t('brands.empty.body')}
        action={
          <Button asChild variant="primary">
            <Link to="/brands">{t('brands.addFirst')}</Link>
          </Button>
        }
        className="mx-auto max-w-3xl"
      />
    );
  }
  if (!plans.query.data) return null;

  const { month, plan } = plans.query.data;
  const canEdit = roleAtLeast(organization.role, 'editor');
  const canApprove = roleAtLeast(organization.role, 'admin');
  const busy =
    plans.write.isPending ||
    plans.edit.isPending ||
    plans.approve.isPending ||
    plans.reopen.isPending;
  const failed =
    plans.write.isError || plans.edit.isError || plans.approve.isError || plans.reopen.isError;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="font-display min-w-0 flex-1 text-2xl font-semibold">
          {t('strategy.title', { month: monthName(month, i18n.language) })}
        </h1>
        {plan ? (
          <>
            <Badge tone={plan.status === 'approved' ? 'success' : 'attention'}>
              {t(`strategy.status.${plan.status}`)}
            </Badge>
            {plan.source === 'demo' ? <Badge>{t('strategy.demoSource')}</Badge> : null}
          </>
        ) : null}
      </header>
      <p className="text-sm text-muted">{t('strategy.intro', { brand: brand.name })}</p>

      {plans.write.isPending ? (
        <p role="status" className={cx(CARD, 'font-medium')}>
          {t('strategy.writing')}
        </p>
      ) : null}
      {failed ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('strategy.failed')}
        </p>
      ) : null}

      {!plan ? (
        <EmptyState
          title={t('strategy.empty.title')}
          description={t('strategy.empty.body')}
          action={
            canEdit ? (
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => {
                  plans.write.mutate();
                }}
              >
                {t('strategy.write')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {plan.status === 'draft' && (canEdit || canApprove) ? (
            <div className="flex flex-wrap gap-2">
              {canApprove ? (
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() => {
                    plans.approve.mutate();
                  }}
                >
                  {t('strategy.approve')}
                </Button>
              ) : null}
              {canEdit && !editing ? (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    setEditing(true);
                  }}
                >
                  {t('strategy.edit')}
                </Button>
              ) : null}
              {canEdit ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    plans.write.mutate();
                  }}
                >
                  {t('strategy.rewrite')}
                </Button>
              ) : null}
            </div>
          ) : null}
          {plan.status === 'approved' ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="flex-1 text-sm">{t('strategy.approvedNote')}</p>
              {canApprove ? (
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    plans.reopen.mutate();
                  }}
                >
                  {t('strategy.reopen')}
                </Button>
              ) : null}
            </div>
          ) : null}
          {editing && plan.status === 'draft' ? (
            <PlanEditor
              plan={plan.plan}
              pending={plans.edit.isPending}
              onSave={(next) => {
                plans.edit.mutate(next, {
                  onSuccess: () => {
                    setEditing(false);
                  },
                });
              }}
              onCancel={() => {
                setEditing(false);
              }}
            />
          ) : null}
          <PlanBody view={plan} />
        </>
      )}
    </div>
  );
}
