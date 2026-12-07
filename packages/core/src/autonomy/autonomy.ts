import type { TenantTx } from '@amplify/db';
import type { AutonomyFeatureName, AutonomyLevel, OutgoingPermit } from '@amplify/shared';
import { AUTONOMY_FEATURES, AVAILABLE_LEVELS, DomainError } from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { getOrganization, isMember } from '../identity/index.js';

/** An organisation's autonomy: the pause switch and the level of each kind of action. */
export interface AutonomyView {
  paused: boolean;
  pausedAt: Date | null;
  levels: Record<AutonomyFeatureName, AutonomyLevel>;
}

export const SetLevelInput = z.object({
  feature: z.enum(AUTONOMY_FEATURES),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
export type SetLevelInput = z.infer<typeof SetLevelInput>;

/** Everything starts at level 1, suggest (PRD section 5): nothing goes out until the owner says. */
const DEFAULT_LEVEL: AutonomyLevel = 1;

const asLevel = (level: number): AutonomyLevel =>
  level === 2 || level === 3 ? level : DEFAULT_LEVEL;

/** When the organisation was paused, or null. Also checks that the organisation exists. */
async function pausedAt(tx: TenantTx, orgId: string): Promise<Date | null> {
  await getOrganization(tx, orgId);
  const pause = await tx.autonomyPause.findUnique({
    where: { orgId },
    select: { pausedAt: true },
  });
  return pause?.pausedAt ?? null;
}

async function levelOf(
  tx: TenantTx,
  orgId: string,
  feature: AutonomyFeatureName,
): Promise<AutonomyLevel> {
  const setting = await tx.autonomySetting.findUnique({
    where: { orgId_feature: { orgId, feature } },
    select: { level: true },
  });
  return setting ? asLevel(setting.level) : DEFAULT_LEVEL;
}

/** The current organisation's pause switch and levels. */
export async function getAutonomy(tx: TenantTx, orgId: string): Promise<AutonomyView> {
  const since = await pausedAt(tx, orgId);
  const settings = await tx.autonomySetting.findMany({ where: { orgId } });
  const levels = Object.fromEntries(
    AUTONOMY_FEATURES.map((feature) => [feature, DEFAULT_LEVEL]),
  ) as Record<AutonomyFeatureName, AutonomyLevel>;
  for (const setting of settings) levels[setting.feature] = asLevel(setting.level);
  return { paused: since !== null, pausedAt: since, levels };
}

/**
 * Sets the level of one kind of action. Level 3 is refused until it exists (P2). Recorded in the
 * audit log with the level before and after.
 */
export async function setLevel(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  input: unknown,
): Promise<AutonomyView> {
  await getOrganization(tx, orgId);
  const parsed = SetLevelInput.safeParse(input);
  if (!parsed.success) {
    throw new DomainError('invalid', 'invalid_autonomy_level', 'Choose a feature and a level');
  }
  const { feature, level } = parsed.data;
  if (!(AVAILABLE_LEVELS as readonly number[]).includes(level)) {
    throw new DomainError(
      'invalid',
      'level_not_available',
      'Acting within rules (level 3) is not available yet',
    );
  }
  const before = await levelOf(tx, orgId, feature);
  if (before !== level) {
    await tx.autonomySetting.upsert({
      where: { orgId_feature: { orgId, feature } },
      create: { orgId, feature, level },
      update: { level },
    });
    await recordAudit(tx, {
      orgId,
      actor: { type: 'user', id: actorUserId },
      action: 'autonomy.level_changed',
      target: { type: 'organization', id: orgId },
      metadata: { feature, from: before, to: level },
    });
  }
  return getAutonomy(tx, orgId);
}

/** Turns the pause switch on: from now on no outgoing action gets a permit. */
export async function pause(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
): Promise<AutonomyView> {
  if (!(await pausedAt(tx, orgId))) {
    const now = new Date();
    await tx.autonomyPause.upsert({
      where: { orgId },
      create: { orgId, pausedAt: now },
      update: { pausedAt: now },
    });
    await recordAudit(tx, {
      orgId,
      actor: { type: 'user', id: actorUserId },
      action: 'organization.paused',
      target: { type: 'organization', id: orgId },
    });
  }
  return getAutonomy(tx, orgId);
}

/** Turns the pause switch off. */
export async function resume(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
): Promise<AutonomyView> {
  const since = await pausedAt(tx, orgId);
  if (since) {
    await tx.autonomyPause.update({ where: { orgId }, data: { pausedAt: null } });
    await recordAudit(tx, {
      orgId,
      actor: { type: 'user', id: actorUserId },
      action: 'organization.resumed',
      target: { type: 'organization', id: orgId },
      metadata: { pausedAt: since.toISOString() },
    });
  }
  return getAutonomy(tx, orgId);
}

/** One outgoing action about to happen: what kind, on what, and who said yes to it. */
export interface OutgoingAction {
  feature: AutonomyFeatureName;
  target: { type: string; id: string };
  /** The member who approved this item. Level 2 needs one per item. */
  approvedBy?: string;
}

export type RefusalReason = 'paused' | 'suggest_only' | 'needs_approval';

export type Decision =
  { allowed: true; permit: OutgoingPermit } | { allowed: false; reason: RefusalReason };

/**
 * The check every outgoing action makes first (P0-22, ARCHITECTURE section 4): the pause switch,
 * then the feature's level. Level 1 never lets anything out; level 2 lets out an item a current
 * member approved. An allowed action gets a permit, which the adapter that publishes, sends or
 * spends demands.
 */
export async function decide(
  tx: TenantTx,
  orgId: string,
  action: OutgoingAction,
): Promise<Decision> {
  if (await pausedAt(tx, orgId)) return { allowed: false, reason: 'paused' };
  const level = await levelOf(tx, orgId, action.feature);
  if (level === 1) return { allowed: false, reason: 'suggest_only' };
  if (!action.approvedBy) return { allowed: false, reason: 'needs_approval' };
  if (!(await isMember(tx, orgId, action.approvedBy))) {
    return { allowed: false, reason: 'needs_approval' };
  }
  const permit = {
    orgId,
    feature: action.feature,
    target: { ...action.target },
    approvedBy: action.approvedBy,
    issuedAt: new Date(),
  } as OutgoingPermit;
  return { allowed: true, permit: Object.freeze(permit) };
}

/** Like decide, but a refusal is an error with the reason as its code. */
export async function requirePermit(
  tx: TenantTx,
  orgId: string,
  action: OutgoingAction,
): Promise<OutgoingPermit> {
  const decision = await decide(tx, orgId, action);
  if (decision.allowed) return decision.permit;
  const messages: Record<RefusalReason, string> = {
    paused: 'The organisation is paused: nothing goes out until it is resumed',
    suggest_only: 'This kind of action is set to suggest only',
    needs_approval: 'This item needs a yes from a member first',
  };
  throw new DomainError('forbidden', `autonomy_${decision.reason}`, messages[decision.reason]);
}
