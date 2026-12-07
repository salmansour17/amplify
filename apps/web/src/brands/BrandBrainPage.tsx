import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  TextField,
} from '@amplify/ui';
import type { BadgeTone } from '@amplify/ui';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Fact, FactQuestion, FactStatus } from '../api/queries.ts';
import { roleAtLeast, useFactMutations, useFacts } from '../api/queries.ts';
import { useWorkspace } from '../workspace/Workspace.tsx';
import { AudiencesSection } from './AudiencesSection.tsx';
import { AgentViewSection, BrandKitSection } from './BrandKitSection.tsx';
import { ReviewSection } from './ReviewSection.tsx';
import { WebsiteSection } from './WebsiteSection.tsx';

const TONES: Record<FactStatus, BadgeTone> = {
  verified: 'success',
  unverified: 'attention',
  expired: 'warning',
  retired: 'neutral',
};

/** "3 JOD", or the value alone. Numbers and units stay left to right inside Arabic text. */
function FactValue({ fact }: { fact: Fact }) {
  return (
    <bdi className="font-semibold">
      {fact.value}
      {fact.unit ? ` ${fact.unit}` : ''}
    </bdi>
  );
}

/** One question: an expired or unconfirmed fact, answered with still true, a new value, or no. */
function Question({
  question,
  orgId,
  brandId,
}: {
  question: FactQuestion;
  orgId: string;
  brandId: string;
}) {
  const { t } = useTranslation();
  const { confirm, update, retire } = useFactMutations(orgId, brandId);
  const [changing, setChanging] = useState(false);
  const [value, setValue] = useState(question.fact.value);
  const { fact } = question;
  const busy = confirm.isPending || update.isPending || retire.isPending;

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line bg-ground p-4">
      <p>
        {t(`facts.questions.${question.reason}`, { claim: fact.claim })} <FactValue fact={fact} />
      </p>
      {changing ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (value.trim()) update.mutate({ id: fact.id, value: value.trim() });
          }}
        >
          <TextField
            label={t('facts.newValue')}
            value={value}
            className="min-w-48 flex-1"
            onChange={(event) => {
              setValue(event.target.value);
            }}
          />
          <Button type="submit" size="sm" variant="primary" disabled={busy}>
            {t('facts.save')}
          </Button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="approve"
            disabled={busy}
            onClick={() => {
              confirm.mutate(fact.id);
            }}
          >
            {t('facts.stillTrue')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setChanging(true);
            }}
          >
            {t('facts.changed')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              retire.mutate(fact.id);
            }}
          >
            {t('facts.noLonger')}
          </Button>
        </div>
      )}
      {confirm.isError || update.isError || retire.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('facts.failed')}
        </p>
      ) : null}
    </li>
  );
}

function AddFact({ orgId, brandId }: { orgId: string; brandId: string }) {
  const { t } = useTranslation();
  const { add } = useFactMutations(orgId, brandId);
  const [claim, setClaim] = useState('');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('');
  const [source, setSource] = useState('');
  const [missing, setMissing] = useState(false);

  return (
    <form
      className="flex flex-col gap-3 rounded-lg border border-line bg-ground p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!claim.trim() || !value.trim()) {
          setMissing(true);
          return;
        }
        setMissing(false);
        add.mutate(
          {
            claim: claim.trim(),
            value: value.trim(),
            ...(unit.trim() ? { unit: unit.trim() } : {}),
            ...(source.trim() ? { sourceDetail: source.trim() } : {}),
          },
          {
            onSuccess: () => {
              setClaim('');
              setValue('');
              setUnit('');
              setSource('');
            },
          },
        );
      }}
    >
      <h2 className="font-display text-lg font-semibold">{t('facts.add')}</h2>
      <p className="text-sm text-muted">{t('facts.addHint')}</p>
      <TextField
        label={t('facts.claim')}
        hint={t('facts.claimHint')}
        value={claim}
        maxLength={200}
        onChange={(event) => {
          setClaim(event.target.value);
        }}
        {...(missing && !claim.trim() ? { error: t('facts.required') } : {})}
      />
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <TextField
          label={t('facts.value')}
          value={value}
          maxLength={500}
          onChange={(event) => {
            setValue(event.target.value);
          }}
          {...(missing && !value.trim() ? { error: t('facts.required') } : {})}
        />
        <TextField
          label={t('facts.unit')}
          hint={t('facts.unitHint')}
          value={unit}
          maxLength={40}
          onChange={(event) => {
            setUnit(event.target.value);
          }}
        />
      </div>
      <TextField
        label={t('facts.source')}
        hint={t('facts.sourceHint')}
        value={source}
        maxLength={2048}
        onChange={(event) => {
          setSource(event.target.value);
        }}
      />
      {add.isError ? (
        <p role="alert" className="text-sm font-medium text-warning-strong">
          {t('facts.failed')}
        </p>
      ) : null}
      <Button type="submit" variant="primary" disabled={add.isPending} className="self-start">
        {t('facts.addSubmit')}
      </Button>
    </form>
  );
}

/** The facts ledger (P1-02). Questions come first: a fact past its check date or never
 * confirmed is asked about, never used by an agent. */
function FactsSection({
  orgId,
  brandId,
  canEdit,
}: {
  orgId: string;
  brandId: string;
  canEdit: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { facts, questions } = useFacts(orgId, brandId);

  if (facts.isError || questions.isError) {
    return (
      <ErrorState title={t('facts.loadFailed.title')} description={t('facts.loadFailed.body')} />
    );
  }

  const dates = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });
  const open = questions.data ?? [];

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="questions" className="flex flex-col gap-3">
        <h2 id="questions" className="font-display text-lg font-semibold">
          {t('facts.questions.title')}
        </h2>
        {open.length === 0 ? (
          <p className="text-sm text-muted">{t('facts.questions.none')}</p>
        ) : canEdit ? (
          <ul className="flex flex-col gap-3">
            {open.map((question) => (
              <Question
                key={question.fact.id}
                question={question}
                orgId={orgId}
                brandId={brandId}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">
            {t('facts.questions.forEditors', { count: open.length })}
          </p>
        )}
      </section>

      <section aria-labelledby="facts" className="flex flex-col gap-3">
        <h2 id="facts" className="font-display text-lg font-semibold">
          {t('facts.title')}
        </h2>
        {(facts.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">{t('facts.empty')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-ground">
            {(facts.data ?? []).map((fact) => (
              <li key={fact.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p>
                    {fact.claim}: <FactValue fact={fact} />
                  </p>
                  <p className="text-sm text-muted">
                    {fact.sourceDetail ?? t(`facts.sources.${fact.source}`)}
                    {fact.expiresAt
                      ? ` · ${t('facts.checkBy', { date: dates.format(new Date(fact.expiresAt)) })}`
                      : ''}
                  </p>
                </div>
                <Badge tone={TONES[fact.status]}>{t(`facts.status.${fact.status}`)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canEdit ? <AddFact orgId={orgId} brandId={brandId} /> : null}
    </div>
  );
}

/**
 * The brand brain: the review with its completeness score (P1-08), the facts ledger (P1-02), the
 * audiences (P1-03), the brand kit and what the agents see (P1-04), one tab each.
 */
export function BrandBrainPage() {
  const { t } = useTranslation();
  const { status, organization, brand } = useWorkspace();
  const [tab, setTab] = useState('review');

  if (status === 'error') {
    return (
      <ErrorState
        title={t('facts.loadFailed.title')}
        description={t('facts.loadFailed.body')}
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

  const canEdit = roleAtLeast(organization.role, 'editor');

  return (
    <Tabs value={tab} onValueChange={setTab} className="mx-auto max-w-3xl">
      <TabsList className="flex-wrap">
        <TabsTrigger value="review">{t('brain.tabs.review')}</TabsTrigger>
        <TabsTrigger value="facts">{t('brain.tabs.facts')}</TabsTrigger>
        <TabsTrigger value="audiences">{t('brain.tabs.audiences')}</TabsTrigger>
        <TabsTrigger value="kit">{t('brain.tabs.kit')}</TabsTrigger>
        <TabsTrigger value="agents">{t('brain.tabs.agents')}</TabsTrigger>
        {canEdit ? <TabsTrigger value="website">{t('brain.tabs.website')}</TabsTrigger> : null}
      </TabsList>
      <TabsContent value="review">
        <ReviewSection
          orgId={organization.id}
          brandId={brand.id}
          canConfirm={roleAtLeast(organization.role, 'admin')}
          onEdit={setTab}
        />
      </TabsContent>
      <TabsContent value="facts">
        <FactsSection orgId={organization.id} brandId={brand.id} canEdit={canEdit} />
      </TabsContent>
      <TabsContent value="audiences">
        <AudiencesSection orgId={organization.id} brandId={brand.id} canEdit={canEdit} />
      </TabsContent>
      <TabsContent value="kit">
        <BrandKitSection orgId={organization.id} brandId={brand.id} canEdit={canEdit} />
      </TabsContent>
      <TabsContent value="agents">
        <AgentViewSection orgId={organization.id} brandId={brand.id} />
      </TabsContent>
      {canEdit ? (
        <TabsContent value="website">
          <WebsiteSection orgId={organization.id} brandId={brand.id} />
        </TabsContent>
      ) : null}
    </Tabs>
  );
}
