import { Badge, Button, useToast } from '@amplify/ui';
import { useTranslation } from 'react-i18next';
import type { ContentPost, Role } from '../api/queries.ts';
import { roleAtLeast, useMarkPosted } from '../api/queries.ts';
import { formatDay } from '../workspace/NeedsBrand.tsx';

/** The text to paste on the platform: the caption, then the hashtags. */
export const postText = (post: ContentPost) =>
  [post.caption, post.hashtags.join(' ')].filter(Boolean).join('\n\n');

/**
 * Assisted publishing (P3-04): copy the caption to post it by hand, then mark it as posted.
 * Amplify does not post on the platform itself yet.
 */
export function PostActions({
  orgId,
  post,
  role,
}: {
  orgId: string;
  post: ContentPost;
  role: Role | undefined;
}) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const markPosted = useMarkPosted(orgId, post.brandId);

  if (post.status === 'posted') {
    return (
      <Badge tone="success">
        {post.postedAt
          ? t('publishing.postedOn', { date: formatDay(post.postedAt, i18n.language) })
          : t('publishing.posted')}
      </Badge>
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          void navigator.clipboard.writeText(postText(post)).then(
            () => {
              toast({ tone: 'success', title: t('publishing.copied') });
            },
            () => {
              toast({ tone: 'warning', title: t('publishing.copyFailed') });
            },
          );
        }}
      >
        {t('publishing.copy')}
      </Button>
      {roleAtLeast(role, 'editor') ? (
        <Button
          size="sm"
          disabled={markPosted.isPending}
          onClick={() => {
            markPosted.mutate(post.id, {
              onError: () => {
                toast({ tone: 'warning', title: t('publishing.markFailed') });
              },
            });
          }}
        >
          {t('publishing.markPosted')}
        </Button>
      ) : null}
    </div>
  );
}
