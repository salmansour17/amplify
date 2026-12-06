import type { Organization, PrismaClient, TenantTx } from '@amplify/db';
import { Locale } from '@amplify/db';
import { DomainError } from '@amplify/shared';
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
    await tx.membership.create({ data: { orgId: org.id, userId, role: 'owner' } });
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
  return getOrganization(tx, orgId);
}
