import type { Role, TenantTx } from '@amplify/db';
import { DomainError, isUuid } from '@amplify/shared';
import { recordAudit } from '../audit/index.js';
import { roleAtLeast } from './roles.js';
import { ChangeRoleInput } from './schemas.js';

export interface MemberView {
  id: string;
  userId: string;
  email: string;
  name: string | null;
  role: Role;
}

/** Who is acting: their user id and their role in the current organisation. */
export interface Actor {
  userId: string;
  role: Role;
}

/** The members of the current organisation, oldest first. */
export async function listMembers(tx: TenantTx, orgId: string): Promise<MemberView[]> {
  const members = await tx.membership.findMany({
    where: { orgId },
    include: { user: true },
    orderBy: { createdAt: 'asc' },
  });
  return members.map((member) => ({
    id: member.id,
    userId: member.userId,
    email: member.user.email,
    name: member.user.name,
    role: member.role,
  }));
}

/** True when the user is a member of the current organisation, in any role. */
export async function isMember(tx: TenantTx, orgId: string, userId: string): Promise<boolean> {
  return isUuid(userId) && (await tx.membership.count({ where: { orgId, userId } })) > 0;
}

async function findMember(tx: TenantTx, orgId: string, memberId: string) {
  const member = isUuid(memberId)
    ? await tx.membership.findFirst({ where: { id: memberId, orgId } })
    : null;
  if (!member) throw new DomainError('not_found', 'member_not_found', 'No such member');
  return member;
}

/** Only an owner may make, change or remove an owner. Admins manage everyone else. */
export function checkMayManage(actor: Actor, targetRole: Role, newRole?: Role) {
  const touchesOwner = targetRole === 'owner' || newRole === 'owner';
  if (!roleAtLeast(actor.role, 'admin') || (touchesOwner && actor.role !== 'owner')) {
    throw new DomainError('forbidden', 'owner_only', 'Only an owner can change an owner');
  }
}

/**
 * Locks the organisation's owner rows until the transaction ends and fails if removing one would
 * leave none. The lock stops two people from each removing "the other" last owner at once.
 */
async function checkNotLastOwner(tx: TenantTx, orgId: string) {
  const owners = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM memberships WHERE org_id = ${orgId}::uuid AND role = 'owner' FOR UPDATE`;
  if (owners.length <= 1) {
    throw new DomainError('conflict', 'last_owner', 'An organisation needs at least one owner');
  }
}

/**
 * Changes a member's role, keeping at least one owner. The member is found before the input is
 * checked, so an id from another organisation is "not found" whatever the input says.
 */
export async function changeRole(
  tx: TenantTx,
  orgId: string,
  actor: Actor,
  memberId: string,
  input: unknown,
): Promise<MemberView> {
  const member = await findMember(tx, orgId, memberId);
  const parsed = ChangeRoleInput.safeParse(input ?? {});
  if (!parsed.success) {
    throw new DomainError(
      'invalid',
      'invalid_input',
      parsed.error.issues[0]?.message ?? 'Invalid input',
    );
  }
  const { role } = parsed.data;
  checkMayManage(actor, member.role, role);
  if (member.role === 'owner' && role !== 'owner') await checkNotLastOwner(tx, orgId);
  await tx.membership.update({ where: { id: member.id }, data: { role } });
  if (role !== member.role) {
    await recordAudit(tx, {
      orgId,
      actor: { type: 'user', id: actor.userId },
      action: 'member.role_changed',
      target: { type: 'membership', id: member.id },
      metadata: { userId: member.userId, from: member.role, to: role },
    });
  }
  const updated = (await listMembers(tx, orgId)).find((m) => m.id === member.id);
  if (!updated) throw new DomainError('not_found', 'member_not_found', 'No such member');
  return updated;
}

/** Removes a member from the organisation, keeping at least one owner. */
export async function removeMember(
  tx: TenantTx,
  orgId: string,
  actor: Actor,
  memberId: string,
): Promise<void> {
  const member = await findMember(tx, orgId, memberId);
  checkMayManage(actor, member.role);
  if (member.role === 'owner') await checkNotLastOwner(tx, orgId);
  await tx.membership.delete({ where: { id: member.id } });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actor.userId },
    action: 'member.removed',
    target: { type: 'membership', id: member.id },
    metadata: { userId: member.userId, role: member.role },
  });
}
