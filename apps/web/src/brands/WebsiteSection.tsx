import { Badge, Button, TextField, cx, focusRing } from '@amplify/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SiteReading } from '../api/queries.ts';
import { useOnboarding } from '../api/queries.ts';

const CARD = 'flex gap-3 rounded-lg border border-line bg-ground p-4';

/** What starts ticked: everything the guardrails did not flag. */
const unflagged = (reading: SiteReading, kind: 'facts' | 'audiences') =>
  new Set(
    reading[kind]
      .map((_, index) => index)
      .filter(
        (index) => !reading.findings.some((finding) => finding.path === `${kind}.${String(index)}`),
      ),
  );

/**
 * Fill from website (P1-06, demo scope): Claude reads the business's own site and proposes facts,
 * each with the page it came from, and audiences. Only what the person ticks is added; facts are
 * added unconfirmed, so they become questions on the facts tab.
 */
export function WebsiteSection({ orgId, brandId }: { orgId: string; brandId: string }) {
  const { t } = useTranslation();
  const { read, accept } = useOnboarding(orgId, brandId);
  const [url, setUrl] = useState('');
  const [facts, setFacts] = useState<Set<number>>(new Set());
  const [audiences, setAudiences] = useState<Set<number>>(new Set());
  const reading = read.data;
  const flagged = (path: string) => reading?.findings.some((finding) => finding.path === path);

  const toggle = (set: Set<number>, index: number, update: (next: Set<number>) => void) => {
    const next = new Set(set);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    update(next);
  };

  return (
    <section aria-labelledby="website" className="flex flex-col gap-4">
      <h2 id="website" className="font-display text-lg font-semibold">
        {t('website.title')}
      </h2>
      <p className="text-sm text-muted">{t('website.intro')}</p>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const address = url.trim();
          if (!address) return;
          accept.reset();
          read.mutate(/^https?:\/\//.test(address) ? address : `https://${address}`, {
            onSuccess: (result) => {
              setFacts(unflagged(result, 'facts'));
              setAudiences(unflagged(result, 'audiences'));
            },
          });
        }}
      >
        <TextField
          label={t('website.url')}
          value={url}
          dir="ltr"
          placeholder="example.com"
          className="min-w-64 flex-1"
          onChange={(event) => {
            setUrl(event.target.value);
          }}
        />
        <Button type="submit" variant="primary" disabled={read.isPending || !url.trim()}>
          {t('website.read')}
        </Button>
      </form>
      {read.isPending ? (
        <p role="status" className="text-sm text-muted">
          {t('website.reading')}
        </p>
      ) : null}
      {read.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('website.failed')}
        </p>
      ) : null}
      {accept.isSuccess ? (
        <p role="status" className="text-sm font-medium">
          {t('website.added')}
        </p>
      ) : null}
      {reading && !accept.isSuccess ? (
        <div className="flex flex-col gap-4">
          {reading.voice ? (
            <p className="text-sm">
              <span className="font-medium">{t('website.voice')}</span>{' '}
              <span dir="auto">{reading.voice}</span>
            </p>
          ) : null}
          <h3 className="font-semibold">{t('website.facts', { count: reading.facts.length })}</h3>
          <ul className="flex flex-col gap-2">
            {reading.facts.map((fact, index) => (
              <li key={index} className={CARD}>
                <input
                  type="checkbox"
                  aria-label={t('website.chooseFact', { claim: fact.claim })}
                  className={cx('mt-1 size-4 shrink-0 accent-ink', focusRing)}
                  checked={facts.has(index)}
                  onChange={() => {
                    toggle(facts, index, setFacts);
                  }}
                />
                <div className="flex min-w-0 flex-col gap-1 text-sm">
                  <p dir="auto">
                    {fact.claim}:{' '}
                    <bdi className="font-semibold">
                      {fact.value}
                      {fact.unit ? ` ${fact.unit}` : ''}
                    </bdi>
                  </p>
                  <a
                    href={fact.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    dir="ltr"
                    className="truncate text-muted underline"
                  >
                    {fact.sourceUrl}
                  </a>
                  {flagged(`facts.${String(index)}`) ? (
                    <Badge tone="warning">{t('website.offSite')}</Badge>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <h3 className="font-semibold">
            {t('website.audiences', { count: reading.audiences.length })}
          </h3>
          <ul className="flex flex-col gap-2">
            {reading.audiences.map((audience, index) => (
              <li key={index} className={CARD}>
                <input
                  type="checkbox"
                  aria-label={t('website.chooseAudience', { name: audience.name })}
                  className={cx('mt-1 size-4 shrink-0 accent-ink', focusRing)}
                  checked={audiences.has(index)}
                  onChange={() => {
                    toggle(audiences, index, setAudiences);
                  }}
                />
                <div className="flex flex-col gap-1 text-sm">
                  <p dir="auto" className="font-semibold">
                    {audience.name}
                  </p>
                  <p className="text-muted">
                    {t(`audiences.dialects.${audience.dialect}`, {
                      defaultValue: audience.dialect,
                    })}
                    {audience.platforms.length > 0 ? `, ${audience.platforms.join(', ')}` : ''}
                  </p>
                  {audience.toneNotes ? <p dir="auto">{audience.toneNotes}</p> : null}
                  {flagged(`audiences.${String(index)}`) ? (
                    <Badge tone="warning">{t('website.dialectMismatch')}</Badge>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{t('website.unconfirmed')}</p>
          <div>
            <Button
              variant="approve"
              disabled={accept.isPending || facts.size + audiences.size === 0}
              onClick={() => {
                accept.mutate({
                  facts: reading.facts.filter((_, index) => facts.has(index)),
                  audiences: reading.audiences.filter((_, index) => audiences.has(index)),
                });
              }}
            >
              {t('website.add', { count: facts.size + audiences.size })}
            </Button>
          </div>
          {accept.isError ? (
            <p role="alert" className="text-sm font-medium text-warning-strong">
              {t('website.addFailed')}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
