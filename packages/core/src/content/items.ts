import type { ContentItem, Prisma, TenantTx } from '@amplify/db';
import { checkDraft } from '@amplify/agents';
import type { Draft, DraftFinding, Format, Platform } from '@amplify/shared';
import { DomainError, isUuid } from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { brandContext } from '../brands/index.js';

// Content items (Phase 2 and 3, demo scope): the drafts production writes, edited by people,
// approved at the second gate and given a time on the calendar.

export interface ContentView {
  id: string;
  brandId: string;
  cycleId: string;
  ideaId: string;
  platform: Platform;
  format: Format;
  caption: string;
  hashtags: string[];
  slides: string[];
  dataRequests: string[];
  findings: DraftFinding[];
  status: 'draft' | 'approved';
  scheduledFor: Date | null;
  approvedAt: Date | null;
}

export const view = (row: ContentItem): ContentView => ({
  id: row.id,
  brandId: row.brandId,
  cycleId: row.cycleId,
  ideaId: row.ideaId,
  platform: row.platform,
  format: row.format,
  caption: row.caption,
  hashtags: row.hashtags,
  slides: row.slides,
  dataRequests: row.dataRequests,
  findings: row.findings as unknown as DraftFinding[],
  status: row.status,
  scheduledFor: row.scheduledFor,
  approvedAt: row.approvedAt,
});

const asDraft = (row: ContentItem): Draft => ({
  platform: row.platform,
  format: row.format,
  caption: row.caption,
  hashtags: row.hashtags,
  slides: row.slides,
  dataRequests: row.dataRequests,
});

/** Stores production's drafts for a cycle, each checked by the guardrails first. */
export async function saveDrafts(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  cycleId: string,
  drafts: { ideaId: string; draft: Draft }[],
): Promise<ContentView[]> {
  const context = await brandContext(tx, orgId, brandId);
  const rows: ContentView[] = [];
  for (const { ideaId, draft } of drafts) {
    const row = await tx.contentItem.create({
      data: {
        orgId,
        brandId,
        cycleId,
        ideaId,
        platform: draft.platform,
        format: draft.format,
        caption: draft.caption,
        hashtags: draft.hashtags,
        slides: draft.slides,
        dataRequests: draft.dataRequests,
        findings: checkDraft(draft, context) as unknown as Prisma.InputJsonArray,
      },
    });
    rows.push(view(row));
  }
  return rows;
}

export async function listCycleContent(
  tx: TenantTx,
  orgId: string,
  cycleId: string,
): Promise<ContentView[]> {
  const rows = await tx.contentItem.findMany({
    where: { orgId, cycleId },
    orderBy: [{ scheduledFor: 'asc' }, { createdAt: 'asc' }],
  });
  return rows.map(view);
}

export const EditDraftInput = z.strictObject({
  caption: z.string().trim().min(1).max(5000),
  slides: z.array(z.string().trim().min(1).max(400)).max(10).optional(),
});
export type EditDraftInput = z.infer<typeof EditDraftInput>;

/** A person's edit of a draft caption (and slides): checked by the guardrails again. */
export async function editDraft(
  tx: TenantTx,
  orgId: string,
  userId: string,
  cycleId: string,
  itemId: string,
  input: EditDraftInput,
): Promise<ContentView> {
  const row = isUuid(itemId)
    ? await tx.contentItem.findFirst({ where: { id: itemId, orgId, cycleId } })
    : null;
  if (!row) throw new DomainError('not_found', 'content_not_found', 'No such draft');
  if (row.status !== 'draft') {
    throw new DomainError('conflict', 'content_approved', 'This post is already approved');
  }
  const draft = { ...asDraft(row), caption: input.caption, slides: input.slides ?? row.slides };
  const findings = checkDraft(draft, await brandContext(tx, orgId, row.brandId));
  const updated = await tx.contentItem.update({
    where: { id: row.id },
    data: {
      caption: draft.caption,
      slides: draft.slides,
      findings: findings as unknown as Prisma.InputJsonArray,
    },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: userId },
    action: 'content.edited',
    target: { type: 'content_item', id: row.id },
    metadata: { findings: findings.length },
  });
  return view(updated);
}

/**
 * Approves a cycle's drafts and spreads them over the week: one post a day where it fits, at
 * 15:00 UTC (early evening in Amman and Cairo).
 */
export async function approveAndSchedule(
  tx: TenantTx,
  orgId: string,
  userId: string,
  cycleId: string,
  weekStart: Date,
): Promise<ContentView[]> {
  const rows = await tx.contentItem.findMany({
    where: { orgId, cycleId, status: 'draft' },
    orderBy: { createdAt: 'asc' },
  });
  const now = new Date();
  const result: ContentView[] = [];
  for (const [index, row] of rows.entries()) {
    const day = Math.floor((index * 7) / Math.max(rows.length, 1));
    const when = new Date(weekStart);
    when.setUTCDate(when.getUTCDate() + day);
    when.setUTCHours(15, 0, 0, 0);
    const updated = await tx.contentItem.update({
      where: { id: row.id },
      data: { status: 'approved', approvedBy: userId, approvedAt: now, scheduledFor: when },
    });
    result.push(view(updated));
  }
  return result;
}

/** Approved posts with a time between `from` and `to`, for the calendar and Today. */
export async function listScheduled(
  tx: TenantTx,
  orgId: string,
  range: { from: Date; to: Date; brandId?: string },
): Promise<ContentView[]> {
  const rows = await tx.contentItem.findMany({
    where: {
      orgId,
      status: 'approved',
      scheduledFor: { gte: range.from, lt: range.to },
      ...(range.brandId ? { brandId: range.brandId } : {}),
    },
    orderBy: { scheduledFor: 'asc' },
  });
  return rows.map(view);
}
