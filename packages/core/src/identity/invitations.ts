import { createHash, randomBytes } from 'node:crypto';
import type { Locale, PrismaClient, Role, TenantTx } from '@amplify/db';
import { DomainError, isUuid } from '@amplify/shared';
import { recordAudit } from '../audit/index.js';
import type { Actor } from './members.js';
import { checkMayManage } from './members.js';
import { InviteInput } from './schemas.js';

/** How long an invitation link works. */
export const INVITATION_DAYS = 7;

export interface InvitationView {
  id: string;
  email: string;
  role: Role;
  expiresAt: Date;
  createdAt: Date;
}

export type InvitationStatus = 'open' | 'accepted' | 'revoked' | 'expired';

/** What the invitee sees before accepting. */
export interface InvitationPreview {
  organization: { id: string; name: string };
  role: Role;
  status: InvitationStatus;
  /** False when the signed-in account's email is not the address the invitation was sent to. */
  forYou: boolean;
}

/** A new random token for the link. Only its hash is stored. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

/** How a token is stored and looked up: its SHA-256 hash, in hex. The demo seed does the same. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const DAY_MS = 24 * 60 * 60 * 1000;

const view = ({ id, email, role, expiresAt, createdAt }: InvitationView): InvitationView => ({
  id,
  email,
  role,
  expiresAt,
  createdAt,
});

function statusOf(
  invitation: { acceptedAt: Date | null; revokedAt: Date | null; expiresAt: Date },
  now: Date,
): InvitationStatus {
  if (invitation.acceptedAt) return 'accepted';
  if (invitation.revokedAt) return 'revoked';
  if (invitation.expiresAt <= now) return 'expired';
  return 'open';
}

const notFound = () => new DomainError('not_found', 'invitation_not_found', 'No such invitation');

/**
 * Invites an email address to the current organisation with a role. Admins invite anyone but an
 * owner; only an owner invites an owner. Inviting the same address again replaces the earlier
 * invitation. Returns the token for the link: it is not stored and cannot be read again.
 */
export async function inviteMember(
  tx: TenantTx,
  orgId: string,
  actor: Actor,
  input: unknown,
  now = new Date(),
): Promise<{
  invitation: InvitationView;
  token: string;
  organization: { name: string; locale: Locale };
}> {
  const parsed = InviteInput.safeParse(input ?? {});
  if (!parsed.success) {
    throw new DomainError(
      'invalid',
      'invalid_input',
      parsed.error.issues[0]?.message ?? 'Invalid input',
    );
  }
  const { email, role } = parsed.data;
  checkMayManage(actor, role);

  const organization = await tx.organization.findUnique({ where: { id: orgId } });
  if (!organization) {
    throw new DomainError('not_found', 'organization_not_found', 'No such organisation');
  }
  const member = await tx.membership.findFirst({
    where: { orgId, user: { email: { equals: email, mode: 'insensitive' } } },
  });
  if (member) {
    throw new DomainError('conflict', 'already_member', 'This person is already a member');
  }

  await tx.invitation.updateMany({
    where: { orgId, email, acceptedAt: null, revokedAt: null },
    data: { revokedAt: now },
  });
  const token = newToken();
  const invitation = await tx.invitation.create({
    data: {
      orgId,
      email,
      role,
      tokenHash: hashToken(token),
      invitedBy: actor.userId,
      expiresAt: new Date(now.getTime() + INVITATION_DAYS * DAY_MS),
    },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actor.userId },
    action: 'invitation.created',
    target: { type: 'invitation', id: invitation.id },
    metadata: { email, role },
  });
  return {
    invitation: view(invitation),
    token,
    organization: { name: organization.name, locale: organization.locale },
  };
}

/** The current organisation's open invitations, newest first. */
export async function listInvitations(
  tx: TenantTx,
  orgId: string,
  now = new Date(),
): Promise<InvitationView[]> {
  const invitations = await tx.invitation.findMany({
    where: { orgId, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: 'desc' },
  });
  return invitations.map(view);
}

/** Withdraws an open invitation, so its link stops working. Owner invitations need an owner. */
export async function revokeInvitation(
  tx: TenantTx,
  orgId: string,
  actor: Actor,
  invitationId: string,
  now = new Date(),
): Promise<void> {
  const invitation = isUuid(invitationId)
    ? await tx.invitation.findFirst({ where: { id: invitationId, orgId } })
    : null;
  if (!invitation) throw notFound();
  checkMayManage(actor, invitation.role);
  if (statusOf(invitation, now) !== 'open') {
    throw new DomainError('conflict', 'invitation_closed', 'This invitation is no longer open');
  }
  await tx.invitation.update({ where: { id: invitation.id }, data: { revokedAt: now } });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actor.userId },
    action: 'invitation.revoked',
    target: { type: 'invitation', id: invitation.id },
    metadata: { email: invitation.email, role: invitation.role },
  });
}

/**
 * Looks an invitation up by its token for the signed-in user. A system path: the user is not a
 * member yet, so this reads outside row-level security, and only by the token's hash.
 */
export async function previewInvitation(
  db: PrismaClient,
  token: string,
  userId: string,
  now = new Date(),
): Promise<InvitationPreview> {
  const invitation = await db.invitation.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { org: true },
  });
  if (!invitation) throw notFound();
  const user = await db.user.findUnique({ where: { id: userId } });
  return {
    organization: { id: invitation.org.id, name: invitation.org.name },
    role: invitation.role,
    status: statusOf(invitation, now),
    forYou: user?.email.toLowerCase() === invitation.email,
  };
}

/**
 * Accepts an invitation as the signed-in user, who joins the organisation with the invited role.
 * Only the account with the invited email may accept, once, while the invitation is open. A
 * system path, like previewInvitation; the membership is created in the same transaction.
 */
export async function acceptInvitation(
  db: PrismaClient,
  token: string,
  userId: string,
  now = new Date(),
): Promise<{ organization: { id: string; name: string }; role: Role }> {
  return db.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { org: true },
    });
    if (!invitation) throw notFound();
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (user?.email.toLowerCase() !== invitation.email) {
      throw new DomainError(
        'forbidden',
        'wrong_account',
        'This invitation was sent to another email address',
      );
    }
    const status = statusOf(invitation, now);
    if (status !== 'open') {
      throw new DomainError(
        'conflict',
        `invitation_${status}`,
        'This invitation is no longer open',
      );
    }
    const member = await tx.membership.findUnique({
      where: { orgId_userId: { orgId: invitation.orgId, userId } },
    });
    if (member) {
      throw new DomainError('conflict', 'already_member', 'You are already a member');
    }
    // Claims the invitation only if it is still open, so two tabs cannot both accept it.
    const { count } = await tx.invitation.updateMany({
      where: { id: invitation.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: now },
    });
    if (count === 0) {
      throw new DomainError('conflict', 'invitation_accepted', 'This invitation is no longer open');
    }
    const membership = await tx.membership.create({
      data: { orgId: invitation.orgId, userId, role: invitation.role },
    });
    await recordAudit(tx, {
      orgId: invitation.orgId,
      actor: { type: 'user', id: userId },
      action: 'member.joined',
      target: { type: 'membership', id: membership.id },
      metadata: { userId, role: invitation.role, invitationId: invitation.id },
    });
    return {
      organization: { id: invitation.org.id, name: invitation.org.name },
      role: invitation.role,
    };
  });
}
