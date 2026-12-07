import { Badge, Button, EmptyState, ErrorState, cx } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContentPost } from '../api/queries.ts';
import { useCalendar } from '../api/queries.ts';
import type { Role } from '../api/queries.ts';
import { PostActions } from '../publishing/PostActions.tsx';
import { NeedsBrand, formatDay, formatTime } from '../workspace/NeedsBrand.tsx';

const shift = (from: string, days: number) => {
  const date = new Date(`${from}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

function Calendar({ orgId, brandId, role }: { orgId: string; brandId: string; role: Role }) {
  const { t, i18n } = useTranslation();
  const [from, setFrom] = useState('');
  const calendar = useCalendar(orgId, brandId, from);

  if (calendar.isError) {
    return (
      <ErrorState
        title={t('calendar.loadFailed.title')}
        description={t('calendar.loadFailed.body')}
      />
    );
  }
  if (!calendar.data) return null;
  const { posts, weeks } = calendar.data;
  const start = calendar.data.from;
  const days = new Map<string, ContentPost[]>();
  for (const post of posts) {
    const day = (post.scheduledFor ?? '').slice(0, 10);
    days.set(day, [...(days.get(day) ?? []), post]);
  }
  const end = shift(start, weeks * 7 - 1);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-3">
        <h2 className="font-display min-w-0 flex-1 text-lg font-semibold">
          {t('calendar.range', {
            from: formatDay(start, i18n.language),
            to: formatDay(end, i18n.language),
          })}
        </h2>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setFrom(shift(start, -weeks * 7));
          }}
        >
          {t('calendar.earlier')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setFrom(shift(start, weeks * 7));
          }}
        >
          {t('calendar.later')}
        </Button>
      </header>
      {posts.length === 0 ? (
        <EmptyState
          title={t('calendar.empty.title')}
          description={t('calendar.empty.body')}
          action={
            <Button asChild variant="secondary">
              <Link to="/cycles">{t('calendar.toCycles')}</Link>
            </Button>
          }
        />
      ) : (
        <ol className="flex flex-col gap-4">
          {[...days.entries()].map(([day, items]) => (
            <li key={day} className="flex flex-col gap-2">
              <h2 className="font-semibold">{formatDay(day, i18n.language, true)}</h2>
              <ul className="flex flex-col gap-2">
                {items.map((post) => (
                  <li
                    key={post.id}
                    className={cx(
                      'flex flex-wrap items-start gap-3 rounded-lg border border-line bg-ground p-3',
                    )}
                  >
                    <span className="w-16 text-sm font-semibold">
                      {post.scheduledFor ? formatTime(post.scheduledFor, i18n.language) : ''}
                    </span>
                    <Badge tone="brand">{t(`audiences.platformNames.${post.platform}`)}</Badge>
                    <p dir="auto" className="min-w-0 flex-1 truncate text-sm">
                      {post.caption.split('\n')[0]}
                    </p>
                    <Link
                      to="/cycles/$cycleId"
                      params={{ cycleId: post.cycleId }}
                      className="text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {t('calendar.open')}
                    </Link>
                    <div className="basis-full">
                      <PostActions orgId={orgId} post={post} role={role} />
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** The calendar (P3-01, demo scope): approved posts of the current brand, four weeks at a time. */
export function CalendarPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <NeedsBrand>
        {({ organization, brand }) => (
          <Calendar orgId={organization.id} brandId={brand.id} role={organization.role} />
        )}
      </NeedsBrand>
    </div>
  );
}
