import type { ActorType, AuditEvent, Prisma, PrismaClient, TenantTx } from '@amplify/db';

/**
 * Every action the log knows, so a typo cannot start a new kind of event. Add one here when a
 * module starts recording it. Names are `<thing>.<what happened>`, in the past tense.
 */
export const AUDIT_ACTIONS = [
  'auth.signed_in',
  'organization.created',
  'organization.updated',
  'member.joined',
  'member.role_changed',
  'member.removed',
  'invitation.created',
  'invitation.revoked',
  'autonomy.level_changed',
  'organization.paused',
  'organization.resumed',
  'brand.created',
  'brand.updated',
  'brand.archived',
  'brand.restored',
  'fact.added',
  'fact.updated',
  'fact.confirmed',
  'fact.retired',
  'audience.created',
  'audience.updated',
  'audience.archived',
  'audience.restored',
  'brand_kit.updated',
  'brain.section_confirmed',
  'strategy_plan.written',
  'strategy_plan.edited',
  'strategy_plan.approved',
  'strategy_plan.reopened',
  'cycle.started',
  'cycle.ideas_rewritten',
  'cycle.ideas_approved',
  'cycle.drafts_approved',
  'content.edited',
  'content.posted',
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditEntry {
  /** Empty for events outside any organisation, such as a sign-in. */
  orgId: string | null;
  actor: { type: ActorType; id: string | null };
  action: AuditAction;
  target?: { type: string; id: string };
  /** Facts that explain the event: ids, roles, before and after. Never tokens or secrets. */
  metadata?: Prisma.InputJsonObject;
}

export interface AuditEventView {
  id: string;
  action: string;
  actor: { type: ActorType; id: string | null };
  target: { type: string; id: string } | null;
  metadata: Prisma.JsonValue;
  createdAt: Date;
}

/** Anything that can write an audit event: a tenant transaction or the system client. */
type AuditWriter = Pick<TenantTx, 'auditEvent'>;

/**
 * Appends an event to the audit log. Call it inside the transaction that makes the change, so the
 * change and its record commit or fail together. Inside withTenant the event must belong to the
 * current organisation (row-level security checks); events without one are system paths.
 */
export async function recordAudit(tx: AuditWriter, entry: AuditEntry): Promise<void> {
  await tx.auditEvent.create({
    data: {
      orgId: entry.orgId,
      actorType: entry.actor.type,
      actorId: entry.actor.id,
      action: entry.action,
      targetType: entry.target?.type ?? null,
      targetId: entry.target?.id ?? null,
      metadata: entry.metadata ?? {},
    },
  });
}

const view = (event: AuditEvent): AuditEventView => ({
  id: event.id,
  action: event.action,
  actor: { type: event.actorType, id: event.actorId },
  target:
    event.targetType && event.targetId ? { type: event.targetType, id: event.targetId } : null,
  metadata: event.metadata,
  createdAt: event.createdAt,
});

/** The current organisation's events, newest first, a page at a time. */
export async function listAuditEvents(
  tx: TenantTx,
  orgId: string,
  page: { limit?: number; before?: Date } = {},
): Promise<AuditEventView[]> {
  const events = await tx.auditEvent.findMany({
    where: { orgId, ...(page.before ? { createdAt: { lt: page.before } } : {}) },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: Math.min(Math.max(page.limit ?? 50, 1), 200),
  });
  return events.map(view);
}

/**
 * Records a sign-in: the first time a Supabase session is seen, not every request it makes. A
 * system path, since a sign-in belongs to no organisation. A transaction-scoped lock on the
 * session id stops two first requests from recording it twice.
 */
export async function recordSignIn(
  db: PrismaClient,
  signIn: { userId: string; sessionId: string; method: string | null },
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`auth.signed_in:${signIn.sessionId}`}))`;
    const seen = await tx.auditEvent.findFirst({
      where: {
        action: 'auth.signed_in',
        actorType: 'user',
        actorId: signIn.userId,
        metadata: { path: ['sessionId'], equals: signIn.sessionId },
      },
      select: { id: true },
    });
    if (seen) return false;
    await recordAudit(tx, {
      orgId: null,
      actor: { type: 'user', id: signIn.userId },
      action: 'auth.signed_in',
      metadata: { sessionId: signIn.sessionId, method: signIn.method },
    });
    return true;
  });
}
