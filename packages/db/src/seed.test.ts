import { afterAll, describe, expect, it } from 'vitest';
import { DEMO, Role, createDbClient, seedDemo, withTenant, withUser } from './index.ts';

// The demo seed against a migrated database at DATABASE_URL, as in db.test.ts.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [agencyOwner, , reviewer, businessOwner] = DEMO.users;

describe('demo data', () => {
  it('names nothing that could pass for a real business or person, except Balesh', () => {
    const brands = [...DEMO.agency.brands, ...DEMO.business.brands].map((brand) => brand.name);
    expect(brands[0]).toBe('Balesh');
    for (const name of [...brands.slice(1), DEMO.agency.name, DEMO.business.name]) {
      expect(name).toMatch(/^(Example|Demo) /);
    }
    for (const user of DEMO.users) {
      expect(user.name).toMatch(/\(demo\)$/);
      expect(user.email).toMatch(/\.example$/);
    }
    for (const invitation of DEMO.invitations) {
      expect(invitation.email).toMatch(/\.example$/);
    }
  });
});

describe.skipIf(!url)('demo seed', () => {
  const db = createDbClient(url ?? '');
  afterAll(async () => {
    await db.$disconnect();
  });

  it('gives an agency with three brands, Balesh first, and a business with one', async () => {
    const summary = await seedDemo(db);
    expect(summary).toEqual({
      organizations: 2,
      brands: 4,
      users: 4,
      memberships: 4,
      invitations: 2,
    });

    const agencyBrands = await db.brand.findMany({
      where: { orgId: DEMO.agency.id },
      orderBy: { id: 'asc' },
    });
    expect(agencyBrands.map((brand) => brand.name)).toEqual([
      'Balesh',
      'Example café',
      'Example clinic',
    ]);
    expect(agencyBrands[0]?.website).toBeNull();
    expect(await db.brand.count({ where: { orgId: DEMO.business.id } })).toBe(1);
  });

  it('can run again without duplicating anything, and restores edited rows', async () => {
    await seedDemo(db);
    await db.brand.update({ where: { id: DEMO.agency.brands[0].id }, data: { name: 'Changed' } });
    await seedDemo(db);
    const ids = [DEMO.agency.id, DEMO.business.id];
    expect(await db.organization.count({ where: { id: { in: ids } } })).toBe(2);
    expect(await db.brand.count({ where: { orgId: { in: ids } } })).toBe(4);
    expect(await db.membership.count({ where: { orgId: { in: ids } } })).toBe(4);
    expect(await db.invitation.count({ where: { orgId: { in: ids }, acceptedAt: null } })).toBe(2);
    expect(
      (await db.brand.findUniqueOrThrow({ where: { id: DEMO.agency.brands[0].id } })).name,
    ).toBe('Balesh');
  });

  it('is usable through row-level security: each owner sees only their own brands', async () => {
    await seedDemo(db);

    const agencyView = await withTenant(
      db,
      { orgId: DEMO.agency.id, userId: agencyOwner.id },
      (tx) => tx.brand.findMany({ orderBy: { id: 'asc' } }),
    );
    expect(agencyView.map((brand) => brand.name)).toEqual([
      'Balesh',
      'Example café',
      'Example clinic',
    ]);

    const businessView = await withTenant(
      db,
      { orgId: DEMO.business.id, userId: businessOwner.id },
      (tx) => tx.brand.findMany(),
    );
    expect(businessView.map((brand) => brand.name)).toEqual(['Example shop']);

    const reviewerOrgs = await withUser(db, reviewer.id, (tx) =>
      tx.membership.findMany({ select: { orgId: true, role: true } }),
    );
    expect(reviewerOrgs).toEqual([{ orgId: DEMO.agency.id, role: Role.reviewer }]);
  });

  it('refuses to run in production', async () => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(seedDemo(db)).rejects.toThrow('does not run in production');
    } finally {
      process.env.NODE_ENV = before;
    }
  });
});
