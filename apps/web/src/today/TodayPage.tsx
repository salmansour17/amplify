import { Badge, Button, EmptyState, ErrorState } from '@amplify/ui';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { Decision } from '../api/queries.ts';
import { useToday } from '../api/queries.ts';
import { formatDay, formatTime } from '../workspace/NeedsBrand.tsx';
import { PostActions } from '../publishing/PostActions.tsx';
import { useWorkspace } from '../workspace/Workspace.tsx';

/** Today (P4-01, demo scope): what waits on a person across the brands, and the coming posts. */
export function TodayPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { status, organization, selectBrand } = useWorkspace();
  const today = useToday(organization?.id ?? '');

  if (status === 'error' || today.isError) {
    return (
      <ErrorState
        title={t('today.loadFailed.title')}
        description={t('today.loadFailed.body')}
        className="mx-auto max-w-3xl"
      />
    );
  }
  if (!organization || !today.data) return null;
  const { decisions, posts } = today.data;

  const open = (decision: Decision) => {
    selectBrand(decision.brandId);
    if ('cycleId' in decision) {
      void navigate({ to: '/cycles/$cycleId', params: { cycleId: decision.cycleId } });
    } else {
      void navigate({ to: '/strategy' });
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted">
          {new Intl.DateTimeFormat(i18n.language, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }).format(new Date())}
        </p>
      </header>

      <section aria-labelledby="decisions" className="flex flex-col gap-3">
        <h2 id="decisions" className="font-display text-lg font-semibold">
          {t('today.decisions.title', { count: decisions.length })}
        </h2>
        {decisions.length === 0 ? (
          <p className="text-sm text-muted">{t('today.decisions.none')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {decisions.map((decision) => (
              <li
                key={`${decision.kind}-${decision.brandId}`}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-ground p-4"
              >
                <Badge>{decision.brandName}</Badge>
                <span className="min-w-0 flex-1">{t(`today.decisions.${decision.kind}`)}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    open(decision);
                  }}
                >
                  {t('today.decisions.open')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="coming" className="flex flex-col gap-3">
        <h2 id="coming" className="font-display text-lg font-semibold">
          {t('today.posts.title')}
        </h2>
        {posts.length === 0 ? (
          <EmptyState title={t('today.posts.none')} description={t('today.posts.noneBody')} />
        ) : (
          <ul className="flex flex-col gap-2">
            {posts.map((post) => (
              <li
                key={post.id}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-ground p-3"
              >
                <span className="text-sm font-semibold">
                  {post.scheduledFor
                    ? `${formatDay(post.scheduledFor, i18n.language, true)}${t('audiences.listSeparator')}${formatTime(post.scheduledFor, i18n.language)}`
                    : ''}
                </span>
                <Badge>{post.brandName}</Badge>
                <Badge tone="brand">{t(`audiences.platformNames.${post.platform}`)}</Badge>
                <p dir="auto" className="min-w-0 flex-1 truncate text-sm">
                  {post.caption.split('\n')[0]}
                </p>
                <div className="basis-full">
                  <PostActions orgId={organization.id} post={post} role={organization.role} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
