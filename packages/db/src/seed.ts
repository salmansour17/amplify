// Demo data for local development and previews (P0-12): one agency with three brands and one
// business with its own brand. Run it with npm run db:seed, or npm run setup for everything.
//
// Balesh is the real startup from the hand-run prototype (prototype/balesh-cycle-1). Every other
// name is a placeholder that says it is an example: the seed must not invent businesses, people
// or facts. Balesh's website is not recorded in the prototype, so it stays empty.
//
// The ids are fixed so the seed can run again without duplicating anything, and so tests and
// links can point at the demo. The demo users cannot sign in until sign-in arrives (P0-14).
import type { PrismaClient } from './generated/prisma/client.js';
import { Locale, OrganizationKind, Role } from './generated/prisma/enums.js';

export const DEMO = {
  agency: {
    id: '019aee00-0000-7000-8000-000000000001',
    name: 'Demo agency',
    kind: OrganizationKind.agency,
    locale: Locale.ar,
    brands: [
      { id: '019aee00-0000-7000-8000-000000000101', name: 'Balesh', locale: Locale.ar },
      { id: '019aee00-0000-7000-8000-000000000102', name: 'Example café', locale: Locale.ar },
      { id: '019aee00-0000-7000-8000-000000000103', name: 'Example clinic', locale: Locale.en },
    ],
  },
  business: {
    id: '019aee00-0000-7000-8000-000000000002',
    name: 'Demo business',
    kind: OrganizationKind.business,
    locale: Locale.ar,
    brands: [
      { id: '019aee00-0000-7000-8000-000000000201', name: 'Example shop', locale: Locale.ar },
    ],
  },
  users: [
    {
      id: '019aee00-0000-7000-8000-000000001001',
      email: 'owner@agency.example',
      name: 'Agency owner (demo)',
      locale: Locale.ar,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002001', org: 'agency', role: Role.owner },
      ],
    },
    {
      id: '019aee00-0000-7000-8000-000000001002',
      email: 'editor@agency.example',
      name: 'Agency editor (demo)',
      locale: Locale.en,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002002', org: 'agency', role: Role.editor },
      ],
    },
    {
      id: '019aee00-0000-7000-8000-000000001003',
      email: 'reviewer@client.example',
      name: 'Client reviewer (demo)',
      locale: Locale.ar,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002003', org: 'agency', role: Role.reviewer },
      ],
    },
    {
      id: '019aee00-0000-7000-8000-000000001004',
      email: 'owner@business.example',
      name: 'Business owner (demo)',
      locale: Locale.ar,
      memberships: [
        { id: '019aee00-0000-7000-8000-000000002004', org: 'business', role: Role.owner },
      ],
    },
  ],
} as const;

export interface SeedSummary {
  organizations: number;
  brands: number;
  users: number;
  memberships: number;
}

/**
 * Writes the demo data, creating or restoring each row by its fixed id. Runs on the connection's
 * own role (a system path, outside withTenant) and refuses to run in production.
 */
export async function seedDemo(db: PrismaClient): Promise<SeedSummary> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The demo seed does not run in production.');
  }
  const summary: SeedSummary = { organizations: 0, brands: 0, users: 0, memberships: 0 };

  await db.$transaction(async (tx) => {
    for (const org of [DEMO.agency, DEMO.business]) {
      const fields = { name: org.name, kind: org.kind, locale: org.locale };
      await tx.organization.upsert({
        where: { id: org.id },
        create: { id: org.id, ...fields },
        update: fields,
      });
      summary.organizations += 1;
      for (const brand of org.brands) {
        const brandFields = {
          orgId: org.id,
          name: brand.name,
          locale: brand.locale,
          archivedAt: null,
        };
        await tx.brand.upsert({
          where: { id: brand.id },
          create: { id: brand.id, ...brandFields },
          update: brandFields,
        });
        summary.brands += 1;
      }
    }

    for (const user of DEMO.users) {
      const fields = { email: user.email, name: user.name, locale: user.locale };
      await tx.user.upsert({
        where: { id: user.id },
        create: { id: user.id, ...fields },
        update: fields,
      });
      summary.users += 1;
      for (const membership of user.memberships) {
        const orgId = DEMO[membership.org].id;
        // A membership changed or removed since the last run comes back as it was, by its id.
        await tx.membership.deleteMany({
          where: { orgId, userId: user.id, NOT: { id: membership.id } },
        });
        await tx.membership.upsert({
          where: { id: membership.id },
          create: { id: membership.id, orgId, userId: user.id, role: membership.role },
          update: { orgId, userId: user.id, role: membership.role },
        });
        summary.memberships += 1;
      }
    }
  });

  return summary;
}
