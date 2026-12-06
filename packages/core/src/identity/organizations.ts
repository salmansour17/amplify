import type { Organization, PrismaClient, TenantTx } from '@amplify/db';
import { Locale } from '@amplify/db';
import { DomainError } from '@amplify/shared';
import { recordAudit } from '../audit/index.js';
import type { CreateOrganizationInput, UpdateOrganizationInput } from './schemas.js';

export type OrganizationView = Pick<Organization, 'id' | 'name' | 'kind' | 'locale'>;

const view = ({ id, name, kind, locale }: Organization): OrganizationView => ({
  id,
  name,
  kind,
  locale,
});

/**
 * Creates an organisation with its creator as owner, in one transaction. A system path: the
 * application role may not create organisations, so this runs on the connection's own role,
 * and only ever for the signed-in user.
 */
export async function createOrganization(
  db: PrismaClient,
  userId: string,
  input: CreateOrganizationInput,
): Promise<OrganizationView> {
  return db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { name: input.name, kind: input.kind, locale: input.locale ?? Locale.ar },
    });
    const membership = await tx.membership.create({
      data: { orgId: org.id, userId, role: 'owner' },
    });
    await recordAudit(tx, {
      orgId: org.id,
      actor: { type: 'user', id: userId },
      action: 'organization.created',
      target: { type: 'organization', id: org.id },
      metadata: { kind: org.kind, ownerMembershipId: membership.id },
    });
    return view(org);
  });
}

/** The current organisation, read through row-level security. */
export async function getOrganization(tx: TenantTx, orgId: string): Promise<OrganizationView> {
  const org = await tx.organization.findUnique({ where: { id: orgId } });
  if (!org) throw new DomainError('not_found', 'organization_not_found', 'No such organisation');
  return view(org);
}

/** Renames the current organisation or changes its language. */
export async function updateOrganization(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  input: UpdateOrganizationInput,
): Promise<OrganizationView> {
  const { count } = await tx.organization.updateMany({
    where: { id: orgId },
    data: {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.locale === undefined ? {} : { locale: input.locale }),
    },
  });
  if (count === 0)
    throw new DomainError('not_found', 'organization_not_found', 'No such organisation');
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'organization.updated',
    target: { type: 'organization', id: orgId },
    metadata: { changed: Object.keys(input).sort() },
  });
  return getOrganization(tx, orgId);
}
