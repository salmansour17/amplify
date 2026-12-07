import { Badge, Button, EmptyState, ErrorState, cx } from '@amplify/ui';
import type { BadgeTone } from '@amplify/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { CycleSummary } from '../api/queries.ts';
import { ApiError } from '../api/client.ts';
import { roleAtLeast, useCycles } from '../api/queries.ts';
import { NeedsBrand, formatDay } from '../workspace/NeedsBrand.tsx';

export const STATE_TONES: Record<CycleSummary['state'], BadgeTone> = {
  awaiting_idea_approval: 'attention',
  awaiting_draft_approval: 'attention',
  scheduled: 'success',
};

function Cycles({
  orgId,
  brandId,
  canStart,
}: {
  orgId: string;
  brandId: string;
  canStart: boolean;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { list, start } = useCycles(orgId, brandId);
  const noPlan = start.error instanceof ApiError && start.error.code === 'no_approved_plan';

  if (list.isError) {
    return (
      <ErrorState title={t('cycles.loadFailed.title')} description={t('cycles.loadFailed.body')} />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="font-display min-w-0 flex-1 text-2xl font-semibold">{t('cycles.title')}</h2>
        {canStart ? (
          <Button
            variant="primary"
            disabled={start.isPending}
            onClick={() => {
              start.mutate(undefined, {
                onSuccess: (cycle) => {
                  void navigate({ to: '/cycles/$cycleId', params: { cycleId: cycle.id } });
                },
              });
            }}
          >
            {t('cycles.start')}
          </Button>
        ) : null}
      </header>
      <p className="text-sm text-muted">{t('cycles.intro')}</p>
      {start.isPending ? (
        <p role="status" className="rounded-lg border border-line bg-ground p-4 font-medium">
          {t('cycles.starting')}
        </p>
      ) : null}
      {noPlan ? (
        <p role="alert" className="text-sm font-medium">
          {t('cycles.noPlan')}{' '}
          <Link
            to="/strategy"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            {t('cycles.toStrategy')}
          </Link>
        </p>
      ) : start.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('cycles.failed')}
        </p>
      ) : null}
      {list.data && list.data.length === 0 ? (
        <EmptyState title={t('cycles.empty.title')} description={t('cycles.empty.body')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {(list.data ?? []).map((cycle) => (
            <li key={cycle.id}>
              <Link
                to="/cycles/$cycleId"
                params={{ cycleId: cycle.id }}
                className={cx(
                  'flex flex-wrap items-center gap-3 rounded-lg border border-line bg-ground p-4 hover:border-muted',
                )}
              >
                <span className="flex-1 font-semibold">
                  {t('cycles.weekOf', { date: formatDay(cycle.weekStart, i18n.language) })}
                </span>
                <Badge tone={STATE_TONES[cycle.state]}>{t(`cycles.states.${cycle.state}`)}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Weekly cycles (Phase 2, demo scope): start next week's cycle, open earlier ones. */
export function CyclesPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <NeedsBrand>
        {({ organization, brand }) => (
          <Cycles
            orgId={organization.id}
            brandId={brand.id}
            canStart={roleAtLeast(organization.role, 'editor')}
          />
        )}
      </NeedsBrand>
    </div>
  );
}
