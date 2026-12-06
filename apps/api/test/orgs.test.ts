import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Organisations, members and role guards over HTTP (P0-15), as the demo agency's people:
// an owner, an editor and a client reviewer.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const editorMember = editor.memberships[0].id;
const reviewerMember = reviewer.memberships[0].id;
const ownerMember = owner.memberships[0].id;

describe.skipIf(!url)('organisations and roles', () => {
  let app: INestApplication;
  let base: string;
  let authorization: (userId: string) => string;

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] });
    base = await app.getUrl();
    authorization = demoFixture(app).authorization;
  });

  beforeEach(async () => {
    await seedDemo(app.get<PrismaClient>(DB));
  });

  afterAll(async () => {
    await app.close();
  });

  async function call(as: { id: string }, method: string, path: string, body?: unknown) {
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: {
        authorization: authorization(as.id),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? (JSON.parse(text) as Record<string, unknown>) : null,
    };
  }

  it('creates an organisation with its creator as owner', async () => {
    const created = await call(editor, 'POST', '/orgs', { name: '  New agency  ', kind: 'agency' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ name: 'New agency', kind: 'agency', locale: 'ar' });
    const me = await call(editor, 'GET', '/me');
    expect(me.body?.organizations).toContainEqual({
      id: created.body?.id,
      name: 'New agency',
      role: 'owner',
    });
  });

  it('refuses a malformed organisation with the reasons', async () => {
    const response = await call(editor, 'POST', '/orgs', { name: '', kind: 'club', extra: 1 });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'invalid_input' });
    const paths = (response.body?.issues as { path: string }[]).map((issue) => issue.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'kind']));
  });

  it('lets each role do only what it may', async () => {
    expect((await call(reviewer, 'GET', `/orgs/${org}`)).status).toBe(200);
    expect((await call(reviewer, 'GET', `/orgs/${org}/members`)).status).toBe(403);
    expect((await call(reviewer, 'PATCH', `/orgs/${org}`, { name: 'x' })).status).toBe(403);

    const members = await call(editor, 'GET', `/orgs/${org}/members`);
    expect(members.status).toBe(200);
    // Sorted: the seed recreates a removed member, so join order depends on which test ran first.
    expect((members.body as unknown as { role: string }[]).map((m) => m.role).sort()).toEqual([
      'editor',
      'owner',
      'reviewer',
    ]);
    expect((await call(editor, 'PATCH', `/orgs/${org}`, { name: 'x' })).status).toBe(403);
    expect(
      (await call(editor, 'PATCH', `/orgs/${org}/members/${reviewerMember}`, { role: 'editor' }))
        .status,
    ).toBe(403);

    const renamed = await call(owner, 'PATCH', `/orgs/${org}`, {
      name: 'Renamed agency',
      locale: 'en',
    });
    expect(renamed).toMatchObject({ status: 200, body: { name: 'Renamed agency', locale: 'en' } });
  });

  it('lets an admin manage members, but only an owner manage owners', async () => {
    const promoted = await call(owner, 'PATCH', `/orgs/${org}/members/${editorMember}`, {
      role: 'admin',
    });
    expect(promoted).toMatchObject({ status: 200, body: { role: 'admin', email: editor.email } });

    // The editor is now an admin.
    expect(
      (await call(editor, 'PATCH', `/orgs/${org}/members/${reviewerMember}`, { role: 'editor' }))
        .status,
    ).toBe(200);
    const makeOwner = await call(editor, 'PATCH', `/orgs/${org}/members/${reviewerMember}`, {
      role: 'owner',
    });
    expect(makeOwner).toMatchObject({ status: 403, body: { code: 'owner_only' } });
    expect((await call(editor, 'DELETE', `/orgs/${org}/members/${ownerMember}`)).status).toBe(403);

    expect((await call(editor, 'DELETE', `/orgs/${org}/members/${reviewerMember}`)).status).toBe(
      204,
    );
    expect((await call(reviewer, 'GET', `/orgs/${org}`)).status).toBe(404);
  });

  it('never leaves an organisation without an owner', async () => {
    const demote = await call(owner, 'PATCH', `/orgs/${org}/members/${ownerMember}`, {
      role: 'admin',
    });
    expect(demote).toMatchObject({ status: 409, body: { code: 'last_owner' } });
    const leave = await call(owner, 'DELETE', `/orgs/${org}/members/${ownerMember}`);
    expect(leave).toMatchObject({ status: 409, body: { code: 'last_owner' } });

    // With a second owner, the first may step down.
    await call(owner, 'PATCH', `/orgs/${org}/members/${editorMember}`, { role: 'owner' });
    expect(
      (await call(owner, 'PATCH', `/orgs/${org}/members/${ownerMember}`, { role: 'admin' })).status,
    ).toBe(200);
  });

  it('answers 404 for a member that is not in the organisation', async () => {
    const businessOwner = DEMO.users[3].memberships[0].id;
    const response = await call(owner, 'PATCH', `/orgs/${org}/members/${businessOwner}`, {
      role: 'reviewer',
    });
    expect(response).toMatchObject({ status: 404, body: { code: 'member_not_found' } });
  });
});
