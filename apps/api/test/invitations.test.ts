import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { identity } from '@amplify/core';
import type { MockInstance } from 'vitest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import type { Mailer } from '../src/mail/index.js';
import { MAILER } from '../src/mail/index.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Invitations by email over HTTP (P0-16): invite, accept, join with the right role.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, , businessOwner] = DEMO.users;
const org = DEMO.agency.id;
const [agencyInvitation] = DEMO.invitations;

describe.skipIf(!url)('invitations', () => {
  let app: INestApplication;
  let db: PrismaClient;
  let base: string;
  let authorization: (userId: string) => string;
  let send: MockInstance<Mailer['send']>;
  const created: string[] = [];

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] });
    db = app.get<PrismaClient>(DB);
    base = await app.getUrl();
    authorization = demoFixture(app).authorization;
    send = vi.spyOn(app.get<Mailer>(MAILER), 'send');
  });

  beforeEach(async () => {
    await seedDemo(db);
    send.mockClear();
  });

  afterEach(async () => {
    await db.user.deleteMany({ where: { id: { in: created.splice(0) } } });
  });

  afterAll(async () => {
    await app.close();
  });

  /** A person who has signed up but belongs to no organisation yet. */
  async function newUser(email: string) {
    const user = await db.user.create({ data: { id: randomUUID(), email } });
    created.push(user.id);
    return user;
  }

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

  const tokenOf = (link: unknown) => String(link).split('/invite/')[1] ?? '';

  it('invites by email, and the invitee accepts and joins with the invited role', async () => {
    const invited = await call(owner, 'POST', `/orgs/${org}/invitations`, {
      email: '  New.Person@Example.test ',
      role: 'reviewer',
    });
    expect(invited).toMatchObject({
      status: 201,
      body: { email: 'new.person@example.test', role: 'reviewer' },
    });
    const link = String(invited.body?.link);
    expect(link).toMatch(/^http:\/\/localhost:5173\/invite\/[\w-]{43}$/);

    // One email, in the organisation's language (Arabic), with the link.
    expect(send).toHaveBeenCalledTimes(1);
    const [message] = send.mock.calls[0] ?? [];
    expect(message?.to).toBe('new.person@example.test');
    expect(message?.subject).toContain(DEMO.agency.name);
    expect(message?.text).toContain('مراجع');
    expect(message?.text).toContain(link);

    const listed = await call(owner, 'GET', `/orgs/${org}/invitations`);
    expect((listed.body as unknown as { email: string }[]).map((i) => i.email)).toEqual([
      'new.person@example.test',
      agencyInvitation.email,
    ]);

    const invitee = await newUser('new.person@example.test');
    const token = tokenOf(link);
    expect(await call(invitee, 'GET', `/invitations/${token}`)).toMatchObject({
      status: 200,
      body: {
        organization: { id: org, name: DEMO.agency.name },
        role: 'reviewer',
        status: 'open',
        forYou: true,
      },
    });
    expect(await call(invitee, 'POST', `/invitations/${token}/accept`)).toMatchObject({
      status: 200,
      body: { organization: { id: org }, role: 'reviewer' },
    });

    const me = await call(invitee, 'GET', '/me');
    expect(me.body?.organizations).toEqual([{ id: org, name: DEMO.agency.name, role: 'reviewer' }]);
    expect((await call(invitee, 'GET', `/orgs/${org}`)).status).toBe(200);
    expect((await call(invitee, 'GET', `/orgs/${org}/members`)).status).toBe(403);

    // Once only, and no longer listed.
    expect(await call(invitee, 'POST', `/invitations/${token}/accept`)).toMatchObject({
      status: 409,
      body: { code: 'invitation_accepted' },
    });
    expect(await call(invitee, 'GET', `/invitations/${token}`)).toMatchObject({
      body: { status: 'accepted' },
    });
    const after = await call(owner, 'GET', `/orgs/${org}/invitations`);
    expect((after.body as unknown as { email: string }[]).map((i) => i.email)).toEqual([
      agencyInvitation.email,
    ]);
  });

  it('only lets the invited address accept', async () => {
    const preview = await call(businessOwner, 'GET', `/invitations/${agencyInvitation.token}`);
    expect(preview).toMatchObject({ status: 200, body: { forYou: false, status: 'open' } });
    const accepted = await call(
      businessOwner,
      'POST',
      `/invitations/${agencyInvitation.token}/accept`,
    );
    expect(accepted).toMatchObject({ status: 403, body: { code: 'wrong_account' } });
    expect(await db.membership.count({ where: { orgId: org, userId: businessOwner.id } })).toBe(0);

    // The address matches whatever its case.
    const invitee = await newUser('Invitee@Agency.Example');
    expect(
      (await call(invitee, 'POST', `/invitations/${agencyInvitation.token}/accept`)).status,
    ).toBe(200);
  });

  it('answers 404 to a token that does not exist', async () => {
    const response = await call(owner, 'GET', `/invitations/${identity.newToken()}`);
    expect(response).toMatchObject({ status: 404, body: { code: 'invitation_not_found' } });
    const accept = await call(owner, 'POST', `/invitations/not-a-token/accept`);
    expect(accept.status).toBe(404);
  });

  it('keeps who may invite whom to the role rules', async () => {
    expect(
      (
        await call(editor, 'POST', `/orgs/${org}/invitations`, {
          email: 'a@example.test',
          role: 'reviewer',
        })
      ).status,
    ).toBe(403);

    await call(owner, 'PATCH', `/orgs/${org}/members/${editor.memberships[0].id}`, {
      role: 'admin',
    });
    // The editor is now an admin: anyone but an owner.
    expect(
      (
        await call(editor, 'POST', `/orgs/${org}/invitations`, {
          email: 'a@example.test',
          role: 'admin',
        })
      ).status,
    ).toBe(201);
    expect(
      await call(editor, 'POST', `/orgs/${org}/invitations`, {
        email: 'b@example.test',
        role: 'owner',
      }),
    ).toMatchObject({ status: 403, body: { code: 'owner_only' } });
    expect(
      (
        await call(owner, 'POST', `/orgs/${org}/invitations`, {
          email: 'b@example.test',
          role: 'owner',
        })
      ).status,
    ).toBe(201);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('refuses a malformed invitation and a current member', async () => {
    expect(
      await call(owner, 'POST', `/orgs/${org}/invitations`, {
        email: 'not an email',
        role: 'boss',
      }),
    ).toMatchObject({ status: 400, body: { code: 'invalid_input' } });
    expect(
      await call(owner, 'POST', `/orgs/${org}/invitations`, {
        email: editor.email.toUpperCase(),
        role: 'admin',
      }),
    ).toMatchObject({ status: 409, body: { code: 'already_member' } });
    expect(send).not.toHaveBeenCalled();
  });

  it('replaces an earlier invitation to the same address', async () => {
    const first = await call(owner, 'POST', `/orgs/${org}/invitations`, {
      email: agencyInvitation.email,
      role: 'admin',
    });
    expect(first.status).toBe(201);
    expect(await call(owner, 'GET', `/invitations/${agencyInvitation.token}`)).toMatchObject({
      body: { status: 'revoked' },
    });
    const listed = await call(owner, 'GET', `/orgs/${org}/invitations`);
    expect(listed.body).toEqual([
      expect.objectContaining({ email: agencyInvitation.email, role: 'admin' }),
    ]);
  });

  it('stops a revoked or expired link from working', async () => {
    const invitee = await newUser(agencyInvitation.email);
    const revoked = await call(owner, 'DELETE', `/orgs/${org}/invitations/${agencyInvitation.id}`);
    expect(revoked.status).toBe(204);
    expect(
      await call(invitee, 'POST', `/invitations/${agencyInvitation.token}/accept`),
    ).toMatchObject({
      status: 409,
      body: { code: 'invitation_revoked' },
    });
    expect(
      await call(owner, 'DELETE', `/orgs/${org}/invitations/${agencyInvitation.id}`),
    ).toMatchObject({ status: 409, body: { code: 'invitation_closed' } });

    await seedDemo(db);
    await db.invitation.update({
      where: { id: agencyInvitation.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(
      await call(invitee, 'POST', `/invitations/${agencyInvitation.token}/accept`),
    ).toMatchObject({
      status: 409,
      body: { code: 'invitation_expired' },
    });
    expect(await db.membership.count({ where: { userId: invitee.id } })).toBe(0);
  });

  it('does not change the role of someone who is already a member', async () => {
    await db.invitation.update({
      where: { id: agencyInvitation.id },
      data: { email: editor.email, role: 'owner' },
    });
    expect(
      await call(editor, 'POST', `/invitations/${agencyInvitation.token}/accept`),
    ).toMatchObject({
      status: 409,
      body: { code: 'already_member' },
    });
    expect(
      (await db.membership.findUniqueOrThrow({ where: { id: editor.memberships[0].id } })).role,
    ).toBe('editor');
  });
});
