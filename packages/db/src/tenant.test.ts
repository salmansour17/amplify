import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ActorType,
  AutonomyFeature,
  BrainSection,
  CycleSource,
  PlanSource,
  FactSource,
  Locale,
  OrganizationKind,
  Role,
  createDbClient,
  withTenant,
  withUser,
} from './index.ts';

// Row-level security (P0-11) against a migrated database at DATABASE_URL, as in db.test.ts.
// The test connection is a superuser, which bypasses row-level security, so it sets up the data;
// withTenant and withUser switch to the application role, which cannot.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('row-level security', () => {
  const db = createDbClient(url ?? '');
  const id = { orgA: '', orgB: '', brandA: '', brandB: '', userA: '', userB: '', userBoth: '' };

  beforeAll(async () => {
    const orgA = await db.organization.create({
      data: { name: 'A', kind: OrganizationKind.agency },
    });
    const orgB = await db.organization.create({
      data: { name: 'B', kind: OrganizationKind.business },
    });
    const users = await Promise.all(
      ['a', 'b', 'both'].map(() => {
        const userId = randomUUID();
        return db.user.create({ data: { id: userId, email: `${userId}@example.test` } });
      }),
    );
    const [userA, userB, userBoth] = users.map((user) => user.id);
    if (!userA || !userB || !userBoth) throw new Error('Users were not created');
    await db.membership.createMany({
      data: [
        { orgId: orgA.id, userId: userA, role: Role.owner },
        { orgId: orgB.id, userId: userB, role: Role.owner },
        { orgId: orgA.id, userId: userBoth, role: Role.editor },
        { orgId: orgB.id, userId: userBoth, role: Role.reviewer },
      ],
    });
    const brandA = await db.brand.create({ data: { orgId: orgA.id, name: 'Brand A' } });
    const brandB = await db.brand.create({ data: { orgId: orgB.id, name: 'Brand B' } });
    await db.auditEvent.create({
      data: { orgId: orgB.id, actorType: ActorType.system, action: 'test.b' },
    });
    Object.assign(id, {
      orgA: orgA.id,
      orgB: orgB.id,
      brandA: brandA.id,
      brandB: brandB.id,
      userA,
      userB,
      userBoth,
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  const asA = <T>(work: Parameters<typeof withTenant<T>>[2]) =>
    withTenant(db, { orgId: id.orgA, userId: id.userA }, work);

  it('shows nothing and accepts nothing when no tenant is set', async () => {
    await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE amplify_app');
      expect(await tx.organization.count()).toBe(0);
      expect(await tx.user.count()).toBe(0);
      expect(await tx.membership.count()).toBe(0);
      expect(await tx.brand.count()).toBe(0);
      expect(await tx.auditEvent.count()).toBe(0);
    });
    await expect(
      db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe('SET LOCAL ROLE amplify_app');
        await tx.brand.create({ data: { orgId: id.orgA, name: 'No tenant' } });
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it("shows a tenant only its own brands, and only its own organisation's rows", async () => {
    await asA(async (tx) => {
      const brands = await tx.brand.findMany({ where: { id: { in: [id.brandA, id.brandB] } } });
      expect(brands.map((brand) => brand.name)).toEqual(['Brand A']);
      expect(await tx.brand.findUnique({ where: { id: id.brandB } })).toBeNull();
      expect(await tx.brand.count({ where: { orgId: id.orgB } })).toBe(0);
    });
  });

  it("cannot create, change or delete another tenant's rows", async () => {
    await expect(
      asA((tx) => tx.brand.create({ data: { orgId: id.orgB, name: 'Planted' } })),
    ).rejects.toThrow(/row-level security/);
    await asA(async (tx) => {
      expect(
        (await tx.brand.updateMany({ where: { id: id.brandB }, data: { name: 'x' } })).count,
      ).toBe(0);
      expect((await tx.brand.deleteMany({ where: { id: id.brandB } })).count).toBe(0);
      expect(
        (await tx.organization.updateMany({ where: { id: id.orgB }, data: { name: 'x' } })).count,
      ).toBe(0);
    });
    await expect(
      asA((tx) => tx.brand.update({ where: { id: id.brandA }, data: { orgId: id.orgB } })),
    ).rejects.toThrow(/row-level security/);
    expect((await db.brand.findUniqueOrThrow({ where: { id: id.brandB } })).name).toBe('Brand B');
  });

  it('writes within its own tenant', async () => {
    const brand = await asA((tx) => tx.brand.create({ data: { orgId: id.orgA, name: 'New' } }));
    expect(brand.orgId).toBe(id.orgA);
    await asA((tx) => tx.brand.update({ where: { id: brand.id }, data: { name: 'Renamed' } }));
    await asA((tx) => tx.brand.delete({ where: { id: brand.id } }));
  });

  it("shows the current organisation's members, not other organisations' members", async () => {
    await asA(async (tx) => {
      const members = await tx.membership.findMany({
        where: { orgId: { in: [id.orgA, id.orgB] } },
      });
      expect(members.every((member) => member.orgId === id.orgA)).toBe(true);
      expect(members).toHaveLength(2);
      const users = await tx.user.findMany({
        where: { id: { in: [id.userA, id.userB, id.userBoth] } },
      });
      expect(users.map((user) => user.id).sort()).toEqual([id.userA, id.userBoth].sort());
      await expect(
        tx.membership.create({ data: { orgId: id.orgB, userId: id.userA, role: Role.admin } }),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it('keeps the audit log to its organisation', async () => {
    await asA(async (tx) => {
      await tx.auditEvent.create({
        data: { orgId: id.orgA, actorType: ActorType.user, actorId: id.userA, action: 'test.a' },
      });
      expect(await tx.auditEvent.count({ where: { orgId: id.orgB } })).toBe(0);
      expect(await tx.auditEvent.count({ where: { orgId: null } })).toBe(0);
    });
    await expect(
      asA((tx) =>
        tx.auditEvent.create({ data: { orgId: id.orgB, actorType: ActorType.user, action: 'x' } }),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('keeps invitations to their organisation and never deletes them', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    const theirs = await db.invitation.create({
      data: {
        orgId: id.orgB,
        email: 'b@example.test',
        role: Role.editor,
        tokenHash: randomUUID(),
        expiresAt,
      },
    });
    await asA(async (tx) => {
      await tx.invitation.create({
        data: {
          orgId: id.orgA,
          email: 'a@example.test',
          role: Role.editor,
          tokenHash: randomUUID(),
          expiresAt,
        },
      });
      expect(await tx.invitation.findUnique({ where: { id: theirs.id } })).toBeNull();
      expect(
        (
          await tx.invitation.updateMany({
            where: { id: theirs.id },
            data: { revokedAt: new Date() },
          })
        ).count,
      ).toBe(0);
    });
    await expect(
      asA((tx) =>
        tx.invitation.create({
          data: {
            orgId: id.orgB,
            email: 'x@example.test',
            role: Role.owner,
            tokenHash: randomUUID(),
            expiresAt,
          },
        }),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asA((tx) => tx.invitation.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('keeps autonomy settings to their organisation, within levels 1 to 3, never deleted', async () => {
    const theirs = await db.autonomySetting.create({
      data: { orgId: id.orgB, feature: AutonomyFeature.emails, level: 2 },
    });
    await asA(async (tx) => {
      await tx.autonomySetting.create({
        data: { orgId: id.orgA, feature: AutonomyFeature.emails, level: 2 },
      });
      expect(await tx.autonomySetting.findUnique({ where: { id: theirs.id } })).toBeNull();
      expect(
        (await tx.autonomySetting.updateMany({ where: { id: theirs.id }, data: { level: 1 } }))
          .count,
      ).toBe(0);
    });
    await expect(
      asA((tx) =>
        tx.autonomySetting.create({
          data: { orgId: id.orgB, feature: AutonomyFeature.ads, level: 2 },
        }),
      ),
    ).rejects.toThrow(/row-level security/);
    await expect(
      asA((tx) =>
        tx.autonomySetting.create({
          data: { orgId: id.orgA, feature: AutonomyFeature.ads, level: 4 },
        }),
      ),
    ).rejects.toThrow(/autonomy_settings_level_check/);
    await expect(
      asA((tx) => tx.autonomySetting.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('keeps the pause switch to its organisation', async () => {
    const theirs = await db.autonomyPause.create({
      data: { orgId: id.orgB, pausedAt: new Date() },
    });
    await asA(async (tx) => {
      await tx.autonomyPause.create({ data: { orgId: id.orgA, pausedAt: new Date() } });
      expect(await tx.autonomyPause.findUnique({ where: { id: theirs.id } })).toBeNull();
      expect(
        (await tx.autonomyPause.updateMany({ where: { id: theirs.id }, data: { pausedAt: null } }))
          .count,
      ).toBe(0);
    });
    await expect(
      asA((tx) => tx.autonomyPause.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it("keeps facts to their organisation and their organisation's brands, never deleted", async () => {
    const fact = (orgId: string, brandId: string) => ({
      orgId,
      brandId,
      claim: 'Branches',
      value: '3',
      source: FactSource.team,
    });
    const theirs = await db.fact.create({ data: fact(id.orgB, id.brandB) });
    await asA(async (tx) => {
      await tx.fact.create({ data: fact(id.orgA, id.brandA) });
      expect(await tx.fact.findUnique({ where: { id: theirs.id } })).toBeNull();
      expect(
        (await tx.fact.updateMany({ where: { id: theirs.id }, data: { value: '4' } })).count,
      ).toBe(0);
    });
    await expect(asA((tx) => tx.fact.create({ data: fact(id.orgB, id.brandB) }))).rejects.toThrow(
      /row-level security/,
    );
    // Even the system role cannot file a fact under another organisation's brand.
    await expect(db.fact.create({ data: fact(id.orgA, id.brandB) })).rejects.toThrow(
      /facts_brand_id_org_id_fkey|Foreign key/,
    );
    await expect(asA((tx) => tx.fact.deleteMany({ where: { orgId: id.orgA } }))).rejects.toThrow(
      /permission denied/,
    );
  });

  it('keeps audiences to their organisation, with a dialect that fits the language', async () => {
    const audience = (orgId: string, brandId: string, dialect = 'ar-JO') => ({
      orgId,
      brandId,
      name: 'Students',
      language: Locale.ar,
      dialect,
    });
    const theirs = await db.audience.create({ data: audience(id.orgB, id.brandB) });
    await asA(async (tx) => {
      await tx.audience.create({ data: audience(id.orgA, id.brandA) });
      expect(await tx.audience.findUnique({ where: { id: theirs.id } })).toBeNull();
    });
    await expect(
      asA((tx) => tx.audience.create({ data: audience(id.orgB, id.brandB) })),
    ).rejects.toThrow(/row-level security/);
    await expect(db.audience.create({ data: audience(id.orgA, id.brandB) })).rejects.toThrow(
      /audiences_brand_id_org_id_fkey|Foreign key/,
    );
    // The database itself refuses a dialect of another language, or none.
    for (const dialect of ['en-GB', '', 'ar']) {
      await expect(
        db.audience.create({ data: audience(id.orgA, id.brandA, dialect) }),
        dialect,
      ).rejects.toThrow(/audiences_dialect_fits_language|check constraint/);
    }
    await expect(
      asA((tx) => tx.audience.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('keeps brand kits to their organisation, one per brand', async () => {
    const theirs = await db.brandKit.create({ data: { orgId: id.orgB, brandId: id.brandB } });
    await asA(async (tx) => {
      await tx.brandKit.create({ data: { orgId: id.orgA, brandId: id.brandA, voice: 'Warm' } });
      expect(await tx.brandKit.findUnique({ where: { id: theirs.id } })).toBeNull();
      expect(
        (await tx.brandKit.updateMany({ where: { id: theirs.id }, data: { voice: 'x' } })).count,
      ).toBe(0);
    });
    await expect(
      db.brandKit.create({ data: { orgId: id.orgA, brandId: id.brandA } }),
    ).rejects.toThrow(/Unique constraint|brand_kits_brand_id_org_id_key/);
    await expect(
      db.brandKit.create({ data: { orgId: id.orgA, brandId: id.brandB } }),
    ).rejects.toThrow(/brand_kits_brand_id_org_id_fkey|Foreign key/);
    await expect(
      asA((tx) => tx.brandKit.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('keeps brain reviews to their organisation', async () => {
    const review = (orgId: string, brandId: string) => ({
      orgId,
      brandId,
      section: BrainSection.voice,
      fingerprint: 'abc',
      confirmedAt: new Date(),
    });
    const theirs = await db.brainReview.create({ data: review(id.orgB, id.brandB) });
    await asA(async (tx) => {
      await tx.brainReview.create({ data: review(id.orgA, id.brandA) });
      expect(await tx.brainReview.findUnique({ where: { id: theirs.id } })).toBeNull();
    });
    await expect(
      asA((tx) => tx.brainReview.create({ data: review(id.orgB, id.brandB) })),
    ).rejects.toThrow(/row-level security|Unique constraint/);
    await expect(db.brainReview.create({ data: review(id.orgA, id.brandB) })).rejects.toThrow(
      /brain_reviews_brand_id_org_id_fkey|Foreign key/,
    );
    await expect(
      asA((tx) => tx.brainReview.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('keeps strategy plans to their organisation', async () => {
    const plan = (orgId: string, brandId: string, month = '2026-12-01') => ({
      orgId,
      brandId,
      month: new Date(month),
      source: PlanSource.demo,
      plan: {},
    });
    const theirs = await db.strategyPlan.create({ data: plan(id.orgB, id.brandB) });
    await asA(async (tx) => {
      await tx.strategyPlan.create({ data: plan(id.orgA, id.brandA) });
      expect(await tx.strategyPlan.findUnique({ where: { id: theirs.id } })).toBeNull();
      expect(
        (await tx.strategyPlan.updateMany({ where: { id: theirs.id }, data: { plan: { x: 1 } } }))
          .count,
      ).toBe(0);
    });
    await expect(
      asA((tx) => tx.strategyPlan.create({ data: plan(id.orgB, id.brandB, '2027-01-01') })),
    ).rejects.toThrow(/row-level security/);
    await expect(db.strategyPlan.create({ data: plan(id.orgA, id.brandB) })).rejects.toThrow(
      /strategy_plans_brand_id_org_id_fkey|Foreign key/,
    );
    await expect(
      db.strategyPlan.create({ data: plan(id.orgA, id.brandA, '2027-02-03') }),
    ).rejects.toThrow(/strategy_plans_month_first_day|check constraint/);
    await expect(
      asA((tx) => tx.strategyPlan.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('keeps cycles, their ideas and posts to their organisation', async () => {
    const planOf = (orgId: string, brandId: string) =>
      db.strategyPlan.create({
        data: { orgId, brandId, month: new Date('2025-01-01'), source: PlanSource.demo, plan: {} },
      });
    const cycleOf = async (orgId: string, brandId: string) => {
      const plan = await planOf(orgId, brandId);
      const cycle = await db.cycle.create({
        data: {
          orgId,
          brandId,
          planId: plan.id,
          weekStart: new Date('2025-01-05'),
          source: CycleSource.demo,
        },
      });
      const idea = await db.cycleIdea.create({
        data: { orgId, cycleId: cycle.id, position: 0, idea: {}, review: {} },
      });
      const post = await db.contentItem.create({
        data: {
          orgId,
          brandId,
          cycleId: cycle.id,
          ideaId: idea.id,
          platform: 'instagram',
          format: 'static',
          caption: 'x',
        },
      });
      return { plan, cycle, idea, post };
    };
    const theirs = await cycleOf(id.orgB, id.brandB);
    const ours = await cycleOf(id.orgA, id.brandA);
    await asA(async (tx) => {
      expect(await tx.cycle.findUnique({ where: { id: theirs.cycle.id } })).toBeNull();
      expect(await tx.cycleIdea.findUnique({ where: { id: theirs.idea.id } })).toBeNull();
      expect(await tx.contentItem.findUnique({ where: { id: theirs.post.id } })).toBeNull();
      expect(await tx.contentItem.count({ where: { id: ours.post.id } })).toBe(1);
    });
    // Another organisation's plan, cycle or idea cannot be linked.
    await expect(
      db.cycle.create({
        data: {
          orgId: id.orgA,
          brandId: id.brandA,
          planId: theirs.plan.id,
          weekStart: new Date('2025-01-12'),
          source: CycleSource.demo,
        },
      }),
    ).rejects.toThrow(/cycles_plan_id_org_id_fkey|Foreign key/);
    await expect(
      db.cycleIdea.create({
        data: { orgId: id.orgA, cycleId: theirs.cycle.id, position: 1, idea: {}, review: {} },
      }),
    ).rejects.toThrow(/cycle_ideas_cycle_id_org_id_fkey|Foreign key/);
    await expect(
      db.cycle.create({
        data: {
          orgId: id.orgA,
          brandId: id.brandA,
          planId: ours.plan.id,
          weekStart: new Date('2025-01-07'),
          source: CycleSource.demo,
        },
      }),
    ).rejects.toThrow(/cycles_week_starts_sunday|check constraint/);
    await expect(
      asA((tx) => tx.contentItem.deleteMany({ where: { orgId: id.orgA } })),
    ).rejects.toThrow(/permission denied/);
  });

  it('before an organisation is chosen, shows the user their organisations and nothing else', async () => {
    await withUser(db, id.userBoth, async (tx) => {
      const orgs = await tx.organization.findMany({ where: { id: { in: [id.orgA, id.orgB] } } });
      expect(orgs.map((org) => org.name).sort()).toEqual(['A', 'B']);
      expect(await tx.membership.count({ where: { userId: id.userBoth } })).toBe(2);
      expect(await tx.membership.count({ where: { userId: id.userA } })).toBe(0);
      expect(await tx.brand.count()).toBe(0);
    });
    await withUser(db, id.userA, async (tx) => {
      expect(await tx.organization.count({ where: { id: id.orgB } })).toBe(0);
    });
  });

  it('ends the tenant and the role with the transaction', async () => {
    await asA((tx) => tx.brand.count());
    const [row] = await db.$queryRaw<{ role: string; org: string | null }[]>`
      SELECT current_user AS role, NULLIF(current_setting('app.org_id', true), '') AS org`;
    expect(row?.role).not.toBe('amplify_app');
    expect(row?.org).toBeNull();
  });

  it('refuses an id that is not a UUID', async () => {
    await expect(
      withTenant(db, { orgId: "' OR true --", userId: null }, (tx) => tx.brand.count()),
    ).rejects.toThrow('orgId must be a UUID');
  });

  it('protects every table: forced row-level security, policies, and an app role without bypass', async () => {
    const tables = await db.$queryRaw<
      { table: string; rls: boolean; forced: boolean; policies: number }[]
    >`
      SELECT c.relname AS table, c.relrowsecurity AS rls, c.relforcerowsecurity AS forced,
        (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid
           AND 'amplify_app'::regrole = ANY (p.polroles)) AS policies
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> '_prisma_migrations'
      ORDER BY c.relname`;
    expect(tables.map((t) => t.table)).toEqual([
      'audiences',
      'audit_events',
      'autonomy_pauses',
      'autonomy_settings',
      'brain_reviews',
      'brand_kits',
      'brands',
      'content_items',
      'cycle_ideas',
      'cycles',
      'facts',
      'invitations',
      'memberships',
      'organizations',
      'strategy_plans',
      'users',
    ]);
    for (const table of tables) {
      expect(table, table.table).toMatchObject({ rls: true, forced: true });
      expect(table.policies, table.table).toBeGreaterThan(0);
    }
    const [role] = await db.$queryRaw<{ super: boolean; bypass: boolean }[]>`
      SELECT rolsuper AS super, rolbypassrls AS bypass FROM pg_roles WHERE rolname = 'amplify_app'`;
    expect(role).toEqual({ super: false, bypass: false });
  });
});
