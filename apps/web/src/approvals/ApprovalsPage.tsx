import { Badge, Button, EmptyState, ErrorState } from '@amplify/ui';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { WaitingApproval } from '../api/queries.ts';
import { useApprovals } from '../api/queries.ts';
import { PostActions } from '../publishing/PostActions.tsx';
import { formatDay, formatTime } from '../workspace/NeedsBrand.tsx';
import { useWorkspace } from '../workspace/Workspace.tsx';

const ROW = 'flex flex-wrap items-center gap-3 rounded-lg border border-line bg-ground p-4';

/**
 * The approvals inbox (P3-02, demo scope): decisions waiting across the brands, approved posts to
 * post, and what was posted lately.
 */
export function ApprovalsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { status, organization, selectBrand } = useWorkspace();
  const approvals = useApprovals(organization?.id ?? '');

  if (status === 'error' || approvals.isError) {
    return (
      <ErrorState
        title={t('approvals.loadFailed.title')}
        description={t('approvals.loadFailed.body')}
        className="mx-auto max-w-3xl"
      />
    );
  }
  if (!organization || !approvals.data) return null;
  const { waiting, toPost, posted } = approvals.data;

  const open = (item: WaitingApproval) => {
    selectBrand(item.brandId);
    if ('cycleId' in item) {
      void navigate({ to: '/cycles/$cycleId', params: { cycleId: item.cycleId } });
    } else {
      void navigate({ to: '/strategy' });
    }
  };
  const when = (date: string | null) =>
    date
      ? `${formatDay(date, i18n.language, true)}${t('audiences.listSeparator')}${formatTime(date, i18n.language)}`
      : '';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <p className="text-muted">{t('approvals.intro')}</p>

      <section aria-labelledby="waiting" className="flex flex-col gap-3">
        <h2 id="waiting" className="font-display text-lg font-semibold">
          {t('approvals.waiting.title', { count: waiting.length })}
        </h2>
        {waiting.length === 0 ? (
          <p className="text-sm text-muted">{t('approvals.waiting.none')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {waiting.map((item) => (
              <li key={`${item.kind}-${item.brandId}`} className={ROW}>
                <Badge>{item.brandName}</Badge>
                <span className="min-w-0 flex-1">
                  {t(`approvals.waiting.items_${item.kind}`, { count: item.items })}
                </span>
                {item.kind === 'ideas_to_approve' ? null : item.flagged > 0 ? (
                  <Badge tone="warning">
                    {t('approvals.waiting.flagged', { count: item.flagged })}
                  </Badge>
                ) : (
                  <Badge tone="success">{t('approvals.waiting.clean')}</Badge>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    open(item);
                  }}
                >
                  {t('approvals.waiting.open')}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="to-post" className="flex flex-col gap-3">
        <h2 id="to-post" className="font-display text-lg font-semibold">
          {t('approvals.toPost.title')}
        </h2>
        {toPost.length === 0 ? (
          <EmptyState title={t('approvals.toPost.none')} />
        ) : (
          <ul className="flex flex-col gap-2">
            {toPost.map((post) => (
              <li key={post.id} className={ROW}>
                <span className="text-sm font-semibold">
                  {t('approvals.toPost.due', { date: when(post.scheduledFor) })}
                </span>
                <Badge>{post.brandName}</Badge>
                <Badge tone="brand">{t(`audiences.platformNames.${post.platform}`)}</Badge>
                <p dir="auto" className="min-w-0 basis-full truncate text-sm">
                  {post.caption.split('\n')[0]}
                </p>
                <PostActions orgId={organization.id} post={post} role={organization.role} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="posted" className="flex flex-col gap-3">
        <h2 id="posted" className="font-display text-lg font-semibold">
          {t('approvals.posted.title')}
        </h2>
        {posted.length === 0 ? (
          <p className="text-sm text-muted">{t('approvals.posted.none')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {posted.map((post) => (
              <li key={post.id} className={ROW}>
                <Badge>{post.brandName}</Badge>
                <Badge tone="brand">{t(`audiences.platformNames.${post.platform}`)}</Badge>
                <p dir="auto" className="min-w-0 flex-1 truncate text-sm">
                  {post.caption.split('\n')[0]}
                </p>
                <PostActions orgId={organization.id} post={post} role={organization.role} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
