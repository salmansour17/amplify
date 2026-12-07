import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo, withTenant } from '@amplify/db';
import { autonomy } from '@amplify/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Autonomy (P0-22): levels 1 and 2 per kind of action, the pause switch, and the gate every
// outgoing action goes through. Needs a migrated database at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer, businessOwner] = DEMO.users;
const org = DEMO.agency.id;
const post = { feature: 'social_posts' as const, target: { type: 'post', id: 'post-1' } };

describe.skipIf(!url)('autonomy', () => {
  let app: INestApplication;
  let db: PrismaClient;
  let base: string;
  let authorization: (userId: string) => string;

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] });
    db = app.get<PrismaClient>(DB);
    base = await app.getUrl();
    authorization = demoFixture(app).authorization;
  });

  beforeEach(async () => {
    await seedDemo(db);
  });

  afterAll(async () => {
    await app.close();
  });

  async function call(as: { id: string }, method: string, path: string, body?: unknown) {
    const response = await fetch(`${base}/api/orgs/${org}${path}`, {
      method,
      headers: {
        authorization: authorization(as.id),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  }

  const asOrg = <T>(fn: Parameters<typeof withTenant<T>>[2]) =>
    withTenant(db, { orgId: org, userId: owner.id }, fn);

  it('starts every kind of action at level 1 and unpaused', async () => {
    const { status, body } = await call(reviewer, 'GET', '/autonomy');
    expect(status).toBe(200);
    expect(body).toEqual({
      paused: false,
      pausedAt: null,
      levels: { social_posts: 1, emails: 1, whatsapp: 1, comment_replies: 1, ads: 1 },
    });
  });

  it('lets only the owner change a level, never to 3 yet, and records the change', async () => {
    expect((await call(editor, 'PATCH', '/autonomy', { feature: 'emails', level: 2 })).status).toBe(
      403,
    );
    const raised = await call(owner, 'PATCH', '/autonomy', { feature: 'emails', level: 2 });
    expect(raised.status).toBe(200);
    expect(raised.body.levels).toMatchObject({ emails: 2, social_posts: 1 });

    const three = await call(owner, 'PATCH', '/autonomy', { feature: 'ads', level: 3 });
    expect(three).toMatchObject({ status: 400, body: { code: 'level_not_available' } });
    const nonsense = await call(owner, 'PATCH', '/autonomy', { feature: 'faxes', level: 2 });
    expect(nonsense).toMatchObject({ status: 400, body: { code: 'invalid_autonomy_level' } });

    const events = await db.auditEvent.findMany({
      where: { orgId: org, action: 'autonomy.level_changed' },
      orderBy: { createdAt: 'desc' },
      take: 1,
    });
    expect(events[0]).toMatchObject({
      actorId: owner.id,
      metadata: { feature: 'emails', from: 1, to: 2 },
    });
  });

  it('lets any editor pause, an admin resume, and a reviewer neither', async () => {
    expect((await call(reviewer, 'POST', '/pause')).status).toBe(403);
    const paused = await call(editor, 'POST', '/pause');
    expect(paused).toMatchObject({ status: 200, body: { paused: true } });
    expect((await call(editor, 'POST', '/resume')).status).toBe(403);
    const resumed = await call(owner, 'POST', '/resume');
    expect(resumed).toMatchObject({ status: 200, body: { paused: false, pausedAt: null } });
    const actions = await db.auditEvent.findMany({
      where: { orgId: org, action: { in: ['organization.paused', 'organization.resumed'] } },
      orderBy: { createdAt: 'desc' },
      take: 2,
      select: { action: true, actorId: true },
    });
    expect(actions).toEqual([
      { action: 'organization.resumed', actorId: owner.id },
      { action: 'organization.paused', actorId: editor.id },
    ]);
  });

  it('at level 1 suggests only: nothing goes out, approved or not', async () => {
    expect(await asOrg((tx) => autonomy.decide(tx, org, post))).toEqual({
      allowed: false,
      reason: 'suggest_only',
    });
    expect(
      await asOrg((tx) => autonomy.decide(tx, org, { ...post, approvedBy: owner.id })),
    ).toEqual({ allowed: false, reason: 'suggest_only' });
  });

  it('at level 2 lets out only an item a member of this organisation approved', async () => {
    await asOrg((tx) =>
      autonomy.setLevel(tx, org, owner.id, { feature: 'social_posts', level: 2 }),
    );
    expect(await asOrg((tx) => autonomy.decide(tx, org, post))).toEqual({
      allowed: false,
      reason: 'needs_approval',
    });
    // Someone from another organisation cannot approve this one's posts.
    expect(
      await asOrg((tx) => autonomy.decide(tx, org, { ...post, approvedBy: businessOwner.id })),
    ).toEqual({ allowed: false, reason: 'needs_approval' });

    const permit = await asOrg((tx) =>
      autonomy.requirePermit(tx, org, { ...post, approvedBy: reviewer.id }),
    );
    expect(permit).toMatchObject({
      orgId: org,
      feature: 'social_posts',
      target: { type: 'post', id: 'post-1' },
      approvedBy: reviewer.id,
    });
    expect(Object.isFrozen(permit)).toBe(true);
  });

  it('refuses every outgoing action while paused, whatever the level', async () => {
    await asOrg(async (tx) => {
      await autonomy.setLevel(tx, org, owner.id, { feature: 'social_posts', level: 2 });
      await autonomy.pause(tx, org, editor.id);
    });
    await expect(
      asOrg((tx) => autonomy.requirePermit(tx, org, { ...post, approvedBy: owner.id })),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'autonomy_paused' });
    await asOrg((tx) => autonomy.resume(tx, org, owner.id));
    await expect(
      asOrg((tx) => autonomy.requirePermit(tx, org, { ...post, approvedBy: owner.id })),
    ).resolves.toMatchObject({ feature: 'social_posts' });
  });
});
