import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { ActorType, Locale, OrganizationKind, Role, createDbClient } from './index.ts';

// Runs against a migrated database at DATABASE_URL. CI starts Postgres, applies the migrations
// and sets it. Locally the tests are skipped without DATABASE_URL (see the README).
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('database', () => {
  const db = createDbClient(url ?? '');
  afterAll(async () => {
    await db.$disconnect();
  });

  async function newOrg(kind: OrganizationKind = OrganizationKind.agency) {
    return db.organization.create({ data: { name: `Test ${randomUUID()}`, kind } });
  }

  async function newUser() {
    const id = randomUUID();
    return db.user.create({ data: { id, email: `${id}@example.test` } });
  }

  it('creates an organisation with a member and a brand, in Arabic by default', async () => {
    const org = await newOrg();
    const user = await newUser();
    await db.membership.create({ data: { orgId: org.id, userId: user.id, role: Role.owner } });
    await db.brand.create({ data: { orgId: org.id, name: 'Balesh' } });

    const loaded = await db.organization.findUniqueOrThrow({
      where: { id: org.id },
      include: { memberships: true, brands: true },
    });
    expect(loaded.locale).toBe(Locale.ar);
    expect(loaded.memberships.map((m) => m.role)).toEqual([Role.owner]);
    expect(loaded.brands.map((b) => [b.name, b.locale])).toEqual([['Balesh', Locale.ar]]);
  });

  it('allows one membership per user and organisation', async () => {
    const org = await newOrg();
    const user = await newUser();
    await db.membership.create({ data: { orgId: org.id, userId: user.id, role: Role.editor } });
    await expect(
      db.membership.create({ data: { orgId: org.id, userId: user.id, role: Role.admin } }),
    ).rejects.toThrow();
  });

  it('removes memberships and brands with their organisation', async () => {
    const org = await newOrg(OrganizationKind.business);
    const user = await newUser();
    await db.membership.create({ data: { orgId: org.id, userId: user.id, role: Role.owner } });
    await db.brand.create({ data: { orgId: org.id, name: 'Gone' } });
    await db.organization.delete({ where: { id: org.id } });
    expect(await db.membership.count({ where: { orgId: org.id } })).toBe(0);
    expect(await db.brand.count({ where: { orgId: org.id } })).toBe(0);
    expect(await db.user.count({ where: { id: user.id } })).toBe(1);
  });

  it('records audit events and refuses to change or delete them', async () => {
    const org = await newOrg();
    const event = await db.auditEvent.create({
      data: {
        orgId: org.id,
        actorType: ActorType.user,
        actorId: randomUUID(),
        action: 'membership.role_changed',
        metadata: { from: 'editor', to: 'admin' },
      },
    });
    await expect(
      db.auditEvent.update({ where: { id: event.id }, data: { action: 'nothing' } }),
    ).rejects.toThrow(/append-only/);
    await expect(db.auditEvent.delete({ where: { id: event.id } })).rejects.toThrow(/append-only/);
    await expect(db.$executeRawUnsafe('TRUNCATE audit_events')).rejects.toThrow(/append-only/);
    // An organisation with an audit trail cannot be deleted out from under it.
    await expect(db.organization.delete({ where: { id: org.id } })).rejects.toThrow();
    expect(await db.auditEvent.count({ where: { id: event.id } })).toBe(1);
  });

  it('records an event outside any organisation', async () => {
    const event = await db.auditEvent.create({
      data: { actorType: ActorType.system, action: 'auth.sign_in_failed' },
    });
    expect(event.orgId).toBeNull();
    expect(event.metadata).toEqual({});
  });
});
