import { Badge, Button, ErrorState } from '@amplify/ui';
import type { BadgeTone } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import type { BrainReview, BrainSection } from '../api/queries.ts';
import { useBrainReview } from '../api/queries.ts';

type Status = BrainReview['sections'][number]['status'];

const TONES: Record<Status, BadgeTone> = {
  empty: 'neutral',
  unconfirmed: 'attention',
  confirmed: 'success',
  changed: 'warning',
};

/** Where each section is edited: a tab of this page, or the Brands page for the basics. */
export const EDIT_TAB: Record<BrainSection, 'facts' | 'audiences' | 'kit' | null> = {
  basics: null,
  facts: 'facts',
  audiences: 'audiences',
  voice: 'kit',
  guardrails: 'kit',
  visual: 'kit',
  competitors: 'kit',
};

/**
 * The review of the brand brain (P1-08): how complete it is, and each section to confirm as it
 * is or to edit. A section edited after it was confirmed asks to be confirmed again.
 */
export function ReviewSection({
  orgId,
  brandId,
  canConfirm,
  onEdit,
}: {
  orgId: string;
  brandId: string;
  canConfirm: boolean;
  onEdit: (tab: 'facts' | 'audiences' | 'kit') => void;
}) {
  const { t } = useTranslation();
  const { review, confirm } = useBrainReview(orgId, brandId);

  if (review.isError) {
    return (
      <ErrorState title={t('review.loadFailed.title')} description={t('review.loadFailed.body')} />
    );
  }
  if (!review.data) return null;
  const { score, sections } = review.data;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="completeness" className="flex flex-col gap-2">
        <h2 id="completeness" className="font-display text-lg font-semibold">
          {t('review.title')}
        </h2>
        <p className="text-sm text-muted">{t('review.intro')}</p>
        <div className="flex items-center gap-3">
          <div
            role="progressbar"
            aria-label={t('review.score')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
            className="h-3 flex-1 overflow-hidden rounded-full bg-surface"
          >
            <div
              className="h-full rounded-full bg-ink"
              style={{ inlineSize: `${String(score)}%` }}
            />
          </div>
          <span className="font-semibold">{t('review.percent', { score })}</span>
        </div>
      </section>

      <ul className="flex flex-col gap-3">
        {sections.map((item) => {
          const tab = EDIT_TAB[item.section];
          return (
            <li
              key={item.section}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-ground p-4"
            >
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{t(`review.sections.${item.section}.title`)}</h3>
                <p className="text-sm text-muted">
                  {item.openQuestions
                    ? t('review.openQuestions', { count: item.openQuestions })
                    : t(`review.sections.${item.section}.hint`)}
                </p>
              </div>
              <Badge tone={TONES[item.status]}>{t(`review.status.${item.status}`)}</Badge>
              {tab ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onEdit(tab);
                  }}
                >
                  {t('review.edit')}
                </Button>
              ) : (
                <Button asChild size="sm" variant="ghost">
                  <Link to="/brands">{t('review.edit')}</Link>
                </Button>
              )}
              {canConfirm && item.status !== 'confirmed' ? (
                <Button
                  size="sm"
                  variant="approve"
                  disabled={confirm.isPending || (item.openQuestions ?? 0) > 0}
                  onClick={() => {
                    confirm.mutate(item.section);
                  }}
                >
                  {t('review.confirm')}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {confirm.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('review.failed')}
        </p>
      ) : null}
    </div>
  );
}
