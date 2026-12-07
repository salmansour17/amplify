import type { Cycle, CycleIdea, Prisma, TenantTx } from '@amplify/db';
import type { CriticReview, CycleSource, CycleState, Draft, Idea } from '@amplify/shared';
import { DomainError, isUuid } from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { getBrand } from '../brands/index.js';
import type { ContentView } from '../content/index.js';
import { approveAndSchedule, listCycleContent, saveDrafts } from '../content/index.js';
import type { PlanView } from '../strategy/index.js';
import { currentPlan } from '../strategy/index.js';

// Weekly cycles (Phase 2, demo scope, ARCHITECTURE section 4). The agents run in the API, outside
// any transaction; this module stores what they wrote and moves the cycle through its states:
// awaiting idea approval (gate 1), awaiting draft approval (gate 2), scheduled.

export interface IdeaView {
  id: string;
  position: number;
  idea: Idea;
  review: CriticReview;
  selected: boolean;
}

export interface CycleView {
  id: string;
  brandId: string;
  planId: string;
  /** YYYY-MM-DD, a Sunday. */
  weekStart: string;
  state: CycleState;
  source: CycleSource;
  createdAt: Date;
  ideas: IdeaView[];
  content: ContentView[];
}

export type CycleSummary = Omit<CycleView, 'ideas' | 'content'>;

const day = (date: Date) => date.toISOString().slice(0, 10);

/** The next Sunday after `now`: cycles plan the coming week. */
export function nextWeekStart(now = new Date()): Date {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() + (7 - start.getUTCDay()));
  return start;
}

const summary = (row: Cycle): CycleSummary => ({
  id: row.id,
  brandId: row.brandId,
  planId: row.planId,
  weekStart: day(row.weekStart),
  state: row.state,
  source: row.source,
  createdAt: row.createdAt,
});

const ideaView = (row: CycleIdea): IdeaView => ({
  id: row.id,
  position: row.position,
  idea: row.idea as unknown as Idea,
  review: row.review as unknown as CriticReview,
  selected: row.selected,
});

async function find(tx: TenantTx, orgId: string, brandId: string, cycleId: string) {
  const row = isUuid(cycleId)
    ? await tx.cycle.findFirst({ where: { id: cycleId, orgId, brandId } })
    : null;
  if (!row) throw new DomainError('not_found', 'cycle_not_found', 'No such cycle');
  return row;
}

function expect(row: Cycle, state: CycleState) {
  if (row.state !== state) {
    throw new DomainError('conflict', 'wrong_state', `The cycle is ${row.state}`);
  }
}

export async function listCycles(
  tx: TenantTx,
  orgId: string,
  brandId: string,
): Promise<CycleSummary[]> {
  await getBrand(tx, orgId, brandId);
  const rows = await tx.cycle.findMany({
    where: { orgId, brandId },
    orderBy: { weekStart: 'desc' },
  });
  return rows.map(summary);
}

export async function getCycle(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  cycleId: string,
): Promise<CycleView> {
  const row = await find(tx, orgId, brandId, cycleId);
  const ideas = await tx.cycleIdea.findMany({
    where: { orgId, cycleId: row.id },
    orderBy: { position: 'asc' },
  });
  return {
    ...summary(row),
    ideas: ideas.map(ideaView),
    content: await listCycleContent(tx, orgId, row.id),
  };
}

/** What starting a cycle needs: the approved plan and the week. Refuses when there is no plan. */
export async function cycleStart(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  now = new Date(),
): Promise<{ plan: PlanView; weekStart: Date; existing: CycleSummary | null }> {
  await getBrand(tx, orgId, brandId);
  const plan = await currentPlan(tx, orgId, brandId);
  if (!plan) {
    throw new DomainError('conflict', 'no_approved_plan', 'Approve a monthly plan first');
  }
  const weekStart = nextWeekStart(now);
  const existing = await tx.cycle.findUnique({
    where: { orgId_brandId_weekStart: { orgId, brandId, weekStart } },
  });
  return { plan, weekStart, existing: existing ? summary(existing) : null };
}

const ideaRows = (
  orgId: string,
  cycleId: string,
  ideas: Idea[],
  reviews: CriticReview[],
): Prisma.CycleIdeaCreateManyInput[] =>
  ideas.map((idea, position) => {
    const review = reviews[position] ?? {
      score: 1,
      strengths: '',
      risks: '',
      recommended: false,
    };
    return {
      orgId,
      cycleId,
      position,
      idea: idea as unknown as Prisma.InputJsonObject,
      review: review as unknown as Prisma.InputJsonObject,
      selected: review.recommended,
    };
  });

/** Stores a new cycle with its ideas and their reviews; the recommended ones start selected. */
export async function startCycle(
  tx: TenantTx,
  orgId: string,
  userId: string,
  input: {
    brandId: string;
    planId: string;
    weekStart: Date;
    source: CycleSource;
    ideas: Idea[];
    reviews: CriticReview[];
  },
): Promise<CycleView> {
  const row = await tx.cycle.create({
    data: {
      orgId,
      brandId: input.brandId,
      planId: input.planId,
      weekStart: input.weekStart,
      source: input.source,
      createdBy: userId,
    },
  });
  await tx.cycleIdea.createMany({ data: ideaRows(orgId, row.id, input.ideas, input.reviews) });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'cycle.started',
    target: { type: 'cycle', id: row.id },
    metadata: { weekStart: day(input.weekStart), source: input.source, ideas: input.ideas.length },
  });
  return getCycle(tx, orgId, input.brandId, row.id);
}

/** What the agents need to work on a cycle at gate 1: the cycle and its plan. */
export async function cycleAtIdeas(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  cycleId: string,
): Promise<CycleView> {
  const cycle = await getCycle(tx, orgId, brandId, cycleId);
  if (cycle.state !== 'awaiting_idea_approval') {
    throw new DomainError('conflict', 'wrong_state', `The cycle is ${cycle.state}`);
  }
  return cycle;
}

/** Gate 1, "request changes": the ideas are replaced by new ones. */
export async function replaceIdeas(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  cycleId: string,
  ideas: Idea[],
  reviews: CriticReview[],
): Promise<CycleView> {
  const row = await find(tx, orgId, brandId, cycleId);
  expect(row, 'awaiting_idea_approval');
  await tx.cycleIdea.deleteMany({ where: { orgId, cycleId: row.id } });
  await tx.cycleIdea.createMany({ data: ideaRows(orgId, row.id, ideas, reviews) });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'cycle.ideas_rewritten',
    target: { type: 'cycle', id: row.id },
    metadata: { ideas: ideas.length },
  });
  return getCycle(tx, orgId, brandId, row.id);
}

export const ApproveIdeasInput = z.strictObject({
  ideaIds: z.array(z.uuid()).min(1).max(12),
});

/** Gate 1, "approve": marks the chosen ideas, which then go to production. */
export async function selectIdeas(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  cycleId: string,
  ideaIds: string[],
): Promise<IdeaView[]> {
  const row = await find(tx, orgId, brandId, cycleId);
  expect(row, 'awaiting_idea_approval');
  const ideas = await tx.cycleIdea.findMany({ where: { orgId, cycleId: row.id } });
  const chosen = new Set(ideaIds);
  if (![...chosen].every((id) => ideas.some((idea) => idea.id === id))) {
    throw new DomainError('invalid', 'unknown_idea', 'An idea is not part of this cycle');
  }
  for (const idea of ideas) {
    await tx.cycleIdea.update({ where: { id: idea.id }, data: { selected: chosen.has(idea.id) } });
  }
  return ideas
    .filter((idea) => chosen.has(idea.id))
    .sort((a, b) => a.position - b.position)
    .map((idea) => ideaView({ ...idea, selected: true }));
}

/** After production: stores the drafts and moves the cycle to gate 2. */
export async function saveCycleDrafts(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  cycleId: string,
  drafts: { ideaId: string; draft: Draft }[],
): Promise<CycleView> {
  const row = await find(tx, orgId, brandId, cycleId);
  expect(row, 'awaiting_idea_approval');
  await saveDrafts(tx, orgId, brandId, row.id, drafts);
  await tx.cycle.update({ where: { id: row.id }, data: { state: 'awaiting_draft_approval' } });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'cycle.ideas_approved',
    target: { type: 'cycle', id: row.id },
    metadata: { ideas: drafts.map((d) => d.ideaId) },
  });
  return getCycle(tx, orgId, brandId, row.id);
}

/** Gate 2, "approve": every draft is approved and put on the calendar for the cycle's week. */
export async function approveDrafts(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  cycleId: string,
): Promise<CycleView> {
  const row = await find(tx, orgId, brandId, cycleId);
  expect(row, 'awaiting_draft_approval');
  const scheduled = await approveAndSchedule(tx, orgId, userId, row.id, row.weekStart);
  await tx.cycle.update({ where: { id: row.id }, data: { state: 'scheduled' } });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'cycle.drafts_approved',
    target: { type: 'cycle', id: row.id },
    metadata: { posts: scheduled.length },
  });
  return getCycle(tx, orgId, brandId, row.id);
}

/** Cycles waiting on a person, across the organisation's brands, for Today. */
export async function cyclesAtGates(tx: TenantTx, orgId: string): Promise<CycleSummary[]> {
  const rows = await tx.cycle.findMany({
    where: { orgId, state: { in: ['awaiting_idea_approval', 'awaiting_draft_approval'] } },
    orderBy: { weekStart: 'asc' },
  });
  return rows.map(summary);
}
