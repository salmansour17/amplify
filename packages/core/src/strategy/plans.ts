import type { Prisma, StrategyPlan as PlanRow, TenantTx } from '@amplify/db';
import type { BrandContext, UsageRecord } from '@amplify/agents';
import { StrategyPlanSchema, checkPlan } from '@amplify/agents';
import type { PlanFinding, PlanSource, PlanStatus, StrategyPlan } from '@amplify/shared';
import { DomainError, MONTH } from '@amplify/shared';
import { recordAudit } from '../audit/index.js';
import { brandContext, getBrand } from '../brands/index.js';

// Monthly plans (P1-09, P1-10): the strategist writes a draft, the plan guardrails check it, the
// team edits it, and an admin approves it. An approved plan is what the next cycle works from.

export interface PlanView {
  id: string;
  brandId: string;
  /** YYYY-MM. */
  month: string;
  status: PlanStatus;
  source: PlanSource;
  plan: StrategyPlan;
  findings: PlanFinding[];
  approvedBy: string | null;
  approvedAt: Date | null;
  updatedAt: Date;
}

/** The first day of a YYYY-MM month, or `invalid` for anything else. */
export function monthStart(month: string): Date {
  if (!MONTH.test(month)) throw new DomainError('invalid', 'invalid_month', 'Month is YYYY-MM');
  return new Date(`${month}-01T00:00:00.000Z`);
}

/** The month after `now`, as YYYY-MM: plans are written ahead. */
export function nextMonth(now = new Date()): string {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return next.toISOString().slice(0, 7);
}

const view = (row: PlanRow): PlanView => ({
  id: row.id,
  brandId: row.brandId,
  month: row.month.toISOString().slice(0, 7),
  status: row.status,
  source: row.source,
  plan: row.plan as unknown as StrategyPlan,
  findings: row.findings as unknown as PlanFinding[],
  approvedBy: row.approvedBy,
  approvedAt: row.approvedAt,
  updatedAt: row.updatedAt,
});

const find = (tx: TenantTx, orgId: string, brandId: string, month: string) =>
  tx.strategyPlan.findUnique({
    where: { orgId_brandId_month: { orgId, brandId, month: monthStart(month) } },
  });

/** The brand's plan for a month, or null when none is written yet. */
export async function getPlan(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  month: string,
): Promise<PlanView | null> {
  await getBrand(tx, orgId, brandId);
  const row = await find(tx, orgId, brandId, month);
  return row ? view(row) : null;
}

/** The brand's most recent approved plan, for the cycles that work from it. */
export async function currentPlan(
  tx: TenantTx,
  orgId: string,
  brandId: string,
): Promise<PlanView | null> {
  const row = await tx.strategyPlan.findFirst({
    where: { orgId, brandId, status: 'approved' },
    orderBy: { month: 'desc' },
  });
  return row ? view(row) : null;
}

/** What the strategist reads: the brand context. Read before the call, outside it. */
export function planContext(tx: TenantTx, orgId: string, brandId: string): Promise<BrandContext> {
  return brandContext(tx, orgId, brandId);
}

const draftOnly = (row: PlanRow | null) => {
  if (row?.status === 'approved') {
    throw new DomainError('conflict', 'plan_approved', 'Reopen the approved plan to change it');
  }
};

/**
 * Stores what the strategist wrote as the month's draft, replacing an earlier draft, after the
 * guardrails have checked it against the brand as it is now.
 */
export async function saveWrittenPlan(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  month: string,
  written: { plan: StrategyPlan; source: PlanSource; usage: UsageRecord | null },
): Promise<PlanView> {
  draftOnly(await find(tx, orgId, brandId, month));
  const findings = checkPlan(written.plan, await planContext(tx, orgId, brandId), month);
  const data = {
    status: 'draft' as const,
    source: written.source,
    plan: written.plan as unknown as Prisma.InputJsonObject,
    findings: findings as unknown as Prisma.InputJsonArray,
    usage: (written.usage ?? undefined) as unknown as Prisma.InputJsonObject | undefined,
    createdBy: userId,
  };
  const row = await tx.strategyPlan.upsert({
    where: { orgId_brandId_month: { orgId, brandId, month: monthStart(month) } },
    create: { orgId, brandId, month: monthStart(month), ...data },
    update: data,
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'strategy_plan.written',
    target: { type: 'strategy_plan', id: row.id },
    metadata: { month, source: written.source, findings: findings.length },
  });
  return view(row);
}

/** A person's edit of a draft: checked against the schema and the guardrails again. */
export async function editPlan(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  month: string,
  input: unknown,
): Promise<PlanView> {
  const row = await find(tx, orgId, brandId, month);
  if (!row) throw new DomainError('not_found', 'plan_not_found', 'No plan for this month');
  draftOnly(row);
  const parsed = StrategyPlanSchema.safeParse(input);
  if (!parsed.success) throw new DomainError('invalid', 'invalid_plan', 'The plan is not valid');
  const findings = checkPlan(parsed.data, await planContext(tx, orgId, brandId), month);
  const updated = await tx.strategyPlan.update({
    where: { id: row.id },
    data: {
      plan: parsed.data,
      findings: findings as unknown as Prisma.InputJsonArray,
    },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'strategy_plan.edited',
    target: { type: 'strategy_plan', id: row.id },
    metadata: { month, findings: findings.length },
  });
  return view(updated);
}

/** Approves the month's draft as it is, guardrail findings and all: they stay visible. */
export async function approvePlan(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  month: string,
): Promise<PlanView> {
  const row = await find(tx, orgId, brandId, month);
  if (!row) throw new DomainError('not_found', 'plan_not_found', 'No plan for this month');
  draftOnly(row);
  const updated = await tx.strategyPlan.update({
    where: { id: row.id },
    data: { status: 'approved', approvedBy: userId, approvedAt: new Date() },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'strategy_plan.approved',
    target: { type: 'strategy_plan', id: row.id },
    metadata: { month },
  });
  return view(updated);
}

/** Takes an approved plan back to draft so it can be changed or written again. */
export async function reopenPlan(
  tx: TenantTx,
  orgId: string,
  userId: string,
  brandId: string,
  month: string,
): Promise<PlanView> {
  const row = await find(tx, orgId, brandId, month);
  if (!row) throw new DomainError('not_found', 'plan_not_found', 'No plan for this month');
  const updated = await tx.strategyPlan.update({
    where: { id: row.id },
    data: { status: 'draft', approvedBy: null, approvedAt: null },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'strategy_plan.reopened',
    target: { type: 'strategy_plan', id: row.id },
    metadata: { month },
  });
  return view(updated);
}
