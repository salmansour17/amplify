import type { Fact, FactSource, TenantTx } from '@amplify/db';
import { DomainError, isUuid } from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { getBrand } from './brands.js';

// The facts ledger (P1-02, ARCHITECTURE section 6). Agents use only verified, unexpired facts;
// an unverified or expired fact is a question for the owner, never a number in a draft.

/** A fact checked by a person stays usable this long unless they say otherwise. */
export const DEFAULT_FACT_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

const FACT_SOURCES = [
  'team',
  'website',
  'document',
  'research',
] as const satisfies readonly FactSource[];

const claim = z.string().trim().min(1).max(200);
const value = z.string().trim().min(1).max(500);
const unit = z.string().trim().min(1).max(40);
const sourceDetail = z.string().trim().min(1).max(2048);
/** Days until the fact must be checked again; null for facts that do not go stale. */
const expiresInDays = z.number().int().min(1).max(730).nullable();

export const AddFactInput = z.strictObject({
  claim,
  value,
  unit: unit.optional(),
  source: z.enum(FACT_SOURCES).optional(),
  sourceDetail: sourceDetail.optional(),
  expiresInDays: expiresInDays.optional(),
});
export type AddFactInput = z.infer<typeof AddFactInput>;

/** A correction: whatever changes, the person making it verifies the fact again. */
export const UpdateFactInput = z
  .strictObject({
    claim: claim.optional(),
    value: value.optional(),
    unit: unit.nullable().optional(),
    sourceDetail: sourceDetail.nullable().optional(),
    expiresInDays: expiresInDays.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, { error: 'Give something to change' });
export type UpdateFactInput = z.infer<typeof UpdateFactInput>;

export type FactStatus = 'verified' | 'unverified' | 'expired' | 'retired';

export interface FactView {
  id: string;
  brandId: string;
  claim: string;
  value: string;
  unit: string | null;
  source: FactSource;
  sourceDetail: string | null;
  verifiedBy: string | null;
  verifiedAt: Date | null;
  expiresAt: Date | null;
  retiredAt: Date | null;
  status: FactStatus;
}

export function factStatus(fact: Fact, now: Date): FactStatus {
  if (fact.retiredAt) return 'retired';
  if (!fact.verifiedAt) return 'unverified';
  if (fact.expiresAt && fact.expiresAt.getTime() <= now.getTime()) return 'expired';
  return 'verified';
}

const view = (fact: Fact, now: Date): FactView => ({
  id: fact.id,
  brandId: fact.brandId,
  claim: fact.claim,
  value: fact.value,
  unit: fact.unit,
  source: fact.source,
  sourceDetail: fact.sourceDetail,
  verifiedBy: fact.verifiedBy,
  verifiedAt: fact.verifiedAt,
  expiresAt: fact.expiresAt,
  retiredAt: fact.retiredAt,
  status: factStatus(fact, now),
});

const expiryFrom = (now: Date, days: number | null): Date | null =>
  days === null ? null : new Date(now.getTime() + days * DAY_MS);

/** How long the fact was last good for, so confirming it keeps the same rhythm. */
function lifetimeDays(fact: Fact): number | null {
  if (!fact.expiresAt) return fact.verifiedAt ? null : DEFAULT_FACT_DAYS;
  if (!fact.verifiedAt) return DEFAULT_FACT_DAYS;
  const days = Math.round((fact.expiresAt.getTime() - fact.verifiedAt.getTime()) / DAY_MS);
  return Math.min(Math.max(days, 1), 730);
}

async function findFact(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  factId: string,
): Promise<Fact> {
  const fact =
    isUuid(factId) && isUuid(brandId)
      ? await tx.fact.findFirst({ where: { id: factId, orgId, brandId } })
      : null;
  if (!fact) throw new DomainError('not_found', 'fact_not_found', 'No such fact');
  return fact;
}

const audit = (
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  action: 'fact.added' | 'fact.updated' | 'fact.confirmed' | 'fact.retired',
  fact: Fact,
) =>
  recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action,
    target: { type: 'fact', id: fact.id },
    metadata: { brandId: fact.brandId, claim: fact.claim },
  });

/** One fact of a brand. */
export async function getFact(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  factId: string,
): Promise<FactView> {
  return view(await findFact(tx, orgId, brandId, factId), new Date());
}

/** A brand's facts, newest first; retired ones only when asked. */
export async function listFacts(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  options: { includeRetired?: boolean; now?: Date } = {},
): Promise<FactView[]> {
  await getBrand(tx, orgId, brandId);
  const facts = await tx.fact.findMany({
    where: { orgId, brandId, ...(options.includeRetired ? {} : { retiredAt: null }) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  const now = options.now ?? new Date();
  return facts.map((fact) => view(fact, now));
}

/** A fact from a team member, verified by them as they add it. */
export async function addFact(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  input: AddFactInput,
  now = new Date(),
): Promise<FactView> {
  await getBrand(tx, orgId, brandId);
  const fact = await tx.fact.create({
    data: {
      orgId,
      brandId,
      claim: input.claim,
      value: input.value,
      unit: input.unit ?? null,
      source: input.source ?? 'team',
      sourceDetail: input.sourceDetail ?? null,
      verifiedBy: actorUserId,
      verifiedAt: now,
      expiresAt: expiryFrom(
        now,
        input.expiresInDays === undefined ? DEFAULT_FACT_DAYS : input.expiresInDays,
      ),
    },
  });
  await audit(tx, orgId, actorUserId, 'fact.added', fact);
  return view(fact, now);
}

/**
 * A fact found by an agent or the onboarding crawl (P1-06): stored unverified, so it is a
 * question for the owner until a person confirms it.
 */
export async function proposeFact(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  input: AddFactInput & { source: Exclude<FactSource, 'team'> },
): Promise<FactView> {
  await getBrand(tx, orgId, brandId);
  const fact = await tx.fact.create({
    data: {
      orgId,
      brandId,
      claim: input.claim,
      value: input.value,
      unit: input.unit ?? null,
      source: input.source,
      sourceDetail: input.sourceDetail ?? null,
    },
  });
  return view(fact, new Date());
}

/** Corrects a fact; the person correcting it verifies it again. */
export async function updateFact(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  factId: string,
  input: UpdateFactInput,
  now = new Date(),
): Promise<FactView> {
  const before = await findFact(tx, orgId, brandId, factId);
  if (before.retiredAt) {
    throw new DomainError('conflict', 'fact_retired', 'This fact was retired; add a new one');
  }
  const days = input.expiresInDays === undefined ? lifetimeDays(before) : input.expiresInDays;
  const fact = await tx.fact.update({
    where: { id: before.id },
    data: {
      ...(input.claim === undefined ? {} : { claim: input.claim }),
      ...(input.value === undefined ? {} : { value: input.value }),
      ...(input.unit === undefined ? {} : { unit: input.unit }),
      ...(input.sourceDetail === undefined ? {} : { sourceDetail: input.sourceDetail }),
      verifiedBy: actorUserId,
      verifiedAt: now,
      expiresAt: expiryFrom(now, days),
    },
  });
  await audit(tx, orgId, actorUserId, 'fact.updated', fact);
  return view(fact, now);
}

/** "Still true": verifies the fact again for the same length of time as before. */
export async function confirmFact(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  factId: string,
  now = new Date(),
): Promise<FactView> {
  const before = await findFact(tx, orgId, brandId, factId);
  if (before.retiredAt) {
    throw new DomainError('conflict', 'fact_retired', 'This fact was retired; add a new one');
  }
  const fact = await tx.fact.update({
    where: { id: before.id },
    data: {
      verifiedBy: actorUserId,
      verifiedAt: now,
      expiresAt: expiryFrom(now, lifetimeDays(before)),
    },
  });
  await audit(tx, orgId, actorUserId, 'fact.confirmed', fact);
  return view(fact, now);
}

/** "No longer true": agents stop using it, and it is kept to explain past drafts. */
export async function retireFact(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  factId: string,
  now = new Date(),
): Promise<FactView> {
  const before = await findFact(tx, orgId, brandId, factId);
  if (before.retiredAt) return view(before, now);
  const fact = await tx.fact.update({ where: { id: before.id }, data: { retiredAt: now } });
  await audit(tx, orgId, actorUserId, 'fact.retired', fact);
  return view(fact, now);
}

export interface FactQuestion {
  /** `expired`: was true, must be checked again. `unverified`: found, never confirmed. */
  reason: 'expired' | 'unverified';
  fact: FactView;
}

/**
 * The facts that need a person (P1-02 "facts expire and resurface as questions"): expired ones
 * first, oldest expiry first, then the unverified ones.
 */
export async function factQuestions(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  now = new Date(),
): Promise<FactQuestion[]> {
  const facts = await listFacts(tx, orgId, brandId, { now });
  const expired = facts
    .filter((fact) => fact.status === 'expired')
    .sort((a, b) => (a.expiresAt?.getTime() ?? 0) - (b.expiresAt?.getTime() ?? 0))
    .map((fact) => ({ reason: 'expired' as const, fact }));
  const unverified = facts
    .filter((fact) => fact.status === 'unverified')
    .map((fact) => ({ reason: 'unverified' as const, fact }));
  return [...expired, ...unverified];
}

/** The facts an agent may use: verified by a person and not expired. Nothing else. */
export async function usableFacts(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  now = new Date(),
): Promise<FactView[]> {
  return (await listFacts(tx, orgId, brandId, { now })).filter(
    (fact) => fact.status === 'verified',
  );
}
