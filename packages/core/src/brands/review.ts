import { createHash } from 'node:crypto';
import type { BrainSection, TenantTx } from '@amplify/db';
import { DomainError } from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { listAudiences } from './audiences.js';
import { getBrand } from './brands.js';
import { factQuestions, usableFacts } from './facts.js';
import { getBrandKit } from './kit.js';

// The brand brain review (P1-08): each section of the brain is filled or empty, and confirmed by
// a person or not. A confirmation stores a fingerprint of the section, so any later change shows
// as "changed" and asks to be confirmed again. The completeness score counts both.

export const BRAIN_SECTIONS = [
  'basics',
  'facts',
  'audiences',
  'voice',
  'guardrails',
  'visual',
  'competitors',
] as const satisfies readonly BrainSection[];

export const BrainSectionInput = z.enum(BRAIN_SECTIONS);

/**
 * `empty`: nothing there yet. `unconfirmed`: something there, never confirmed. `confirmed`: confirmed as
 * it is now. `changed`: confirmed once, changed since.
 */
export type SectionStatus = 'empty' | 'unconfirmed' | 'confirmed' | 'changed';

export interface SectionReview {
  section: BrainSection;
  filled: boolean;
  status: SectionStatus;
  /** Facts only: questions still open, which keep the section from counting as filled. */
  openQuestions?: number;
  confirmedBy: string | null;
  confirmedAt: Date | null;
}

export interface BrainReviewView {
  /** 0 to 100: half for each filled section, half for each section confirmed as it is. */
  score: number;
  sections: SectionReview[];
}

interface SectionContent {
  filled: boolean;
  /** Something is there, even if it does not count as filled yet. Defaults to `filled`. */
  present?: boolean;
  content: unknown;
  openQuestions?: number;
}

/** What each section holds now, in a stable shape for the fingerprint. */
async function contents(
  tx: TenantTx,
  orgId: string,
  brandId: string,
): Promise<Record<BrainSection, SectionContent>> {
  const brand = await getBrand(tx, orgId, brandId);
  const [kit, audiences, facts, questions] = await Promise.all([
    getBrandKit(tx, orgId, brandId),
    listAudiences(tx, orgId, brandId),
    usableFacts(tx, orgId, brandId),
    factQuestions(tx, orgId, brandId),
  ]);
  return {
    basics: {
      filled: brand.website !== null,
      content: { name: brand.name, locale: brand.locale, website: brand.website },
    },
    facts: {
      filled: facts.length > 0 && questions.length === 0,
      present: facts.length > 0,
      openQuestions: questions.length,
      content: facts
        .map((fact) => ({ id: fact.id, claim: fact.claim, value: fact.value, unit: fact.unit }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    },
    audiences: {
      filled: audiences.length > 0,
      content: audiences.map(({ brandId: _brand, archived: _archived, ...audience }) => audience),
    },
    voice: {
      filled: kit.voice !== null,
      content: { voice: kit.voice, voiceDo: kit.voiceDo, voiceDont: kit.voiceDont },
    },
    guardrails: {
      filled: kit.bannedPhrases.length > 0 || kit.rules.length > 0,
      content: {
        bannedPhrases: kit.bannedPhrases,
        rules: kit.rules,
        hashtagLimit: kit.hashtagLimit,
      },
    },
    visual: {
      filled: kit.colors.length > 0 || kit.imageStyle !== null,
      content: { colors: kit.colors, fonts: kit.fonts, imageStyle: kit.imageStyle },
    },
    competitors: { filled: kit.competitors.length > 0, content: kit.competitors },
  };
}

const fingerprint = (content: unknown) =>
  createHash('sha256').update(JSON.stringify(content)).digest('hex');

/** The review of a brand's brain: every section's state and the completeness score. */
export async function brainReview(
  tx: TenantTx,
  orgId: string,
  brandId: string,
): Promise<BrainReviewView> {
  const now = await contents(tx, orgId, brandId);
  const reviews = await tx.brainReview.findMany({ where: { orgId, brandId } });
  const sections = BRAIN_SECTIONS.map((section): SectionReview => {
    const { filled, present = filled, content, openQuestions } = now[section];
    const review = reviews.find((r) => r.section === section);
    const status: SectionStatus = review
      ? review.fingerprint === fingerprint(content)
        ? 'confirmed'
        : 'changed'
      : present
        ? 'unconfirmed'
        : 'empty';
    return {
      section,
      filled,
      status,
      ...(openQuestions === undefined ? {} : { openQuestions }),
      confirmedBy: review?.confirmedBy ?? null,
      confirmedAt: review?.confirmedAt ?? null,
    };
  });
  const points = sections.reduce(
    (sum, s) => sum + (s.filled ? 1 : 0) + (s.status === 'confirmed' ? 1 : 0),
    0,
  );
  return { score: Math.round((points / (sections.length * 2)) * 100), sections };
}

/**
 * A person confirms a section as it is now. An empty section can be confirmed too ("we have no
 * competitors"), but facts with open questions cannot: the questions come first.
 */
export async function confirmSection(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  section: BrainSection,
  now = new Date(),
): Promise<BrainReviewView> {
  const current = (await contents(tx, orgId, brandId))[section];
  if (section === 'facts' && (current.openQuestions ?? 0) > 0) {
    throw new DomainError(
      'conflict',
      'questions_open',
      'Answer the open fact questions before confirming the facts',
    );
  }
  const data = {
    fingerprint: fingerprint(current.content),
    confirmedBy: actorUserId,
    confirmedAt: now,
  };
  await tx.brainReview.upsert({
    where: { orgId_brandId_section: { orgId, brandId, section } },
    create: { orgId, brandId, section, ...data },
    update: data,
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'brain.section_confirmed',
    target: { type: 'brand', id: brandId },
    metadata: { section },
  });
  return brainReview(tx, orgId, brandId);
}
