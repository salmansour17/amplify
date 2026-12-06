import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB, SupabaseAuthenticator } from '../src/tenancy/index.js';
import { ISSUER, testSigner } from './auth/tokens.js';
import { demoFixture, startApp } from './isolation/setup.js';

// The audit log (P0-17): sign-ins and role changes recorded. The log is append-only and cannot be
// emptied between tests, so each test reads only the events made after it started.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;

interface EventView {
  action: string;
  actor: { type: string; id: string | null };
  target: { type: string; id: string } | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

describe.skipIf(!url)('audit log', () => {
  let app: INestApplication;
  let db: PrismaClient;
  let base: string;
  let authorization: (userId: string) => string;
  let since: Date;

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] });
    db = app.get<PrismaClient>(DB);
    base = await app.getUrl();
    authorization = demoFixture(app).authorization;
  });

  beforeEach(async () => {
    await seedDemo(db);
    since = new Date();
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
    return { status: response.status, body: text ? (JSON.parse(text) as unknown) : null };
  }

  /** This test's events in the demo agency, oldest first, through the API. */
  async function recent(): Promise<EventView[]> {
    const response = await call(owner, 'GET', `/orgs/${org}/audit-events`);
    expect(response.status).toBe(200);
    return (response.body as EventView[])
      .filter((event) => new Date(event.createdAt) >= since)
      .reverse();
  }

  it('records role changes and removals, with who, whom, before and after', async () => {
    const membership = editor.memberships[0].id;
    await call(owner, 'PATCH', `/orgs/${org}/members/${membership}`, { role: 'admin' });
    // Setting the same role again changes nothing, so it records nothing.
    await call(owner, 'PATCH', `/orgs/${org}/members/${membership}`, { role: 'admin' });
    await call(owner, 'DELETE', `/orgs/${org}/members/${reviewer.memberships[0].id}`);

    expect(await recent()).toEqual([
      expect.objectContaining({
        action: 'member.role_changed',
        actor: { type: 'user', id: owner.id },
        target: { type: 'membership', id: membership },
        metadata: { userId: editor.id, from: 'editor', to: 'admin' },
      }),
      expect.objectContaining({
        action: 'member.removed',
        actor: { type: 'user', id: owner.id },
        target: { type: 'membership', id: reviewer.memberships[0].id },
        metadata: { userId: reviewer.id, role: 'reviewer' },
      }),
    ]);
  });

  it('records nothing for a change that was refused', async () => {
    const refused = await call(owner, 'PATCH', `/orgs/${org}/members/${owner.memberships[0].id}`, {
      role: 'admin',
    });
    expect(refused.status).toBe(409);
    expect(await recent()).toEqual([]);
  });

  it('records invitations and the member who joins through one', async () => {
    const invited = await call(owner, 'POST', `/orgs/${org}/invitations`, {
      email: 'audit.invitee@example.test',
      role: 'editor',
    });
    const invitation = invited.body as { id: string; link: string };
    const invitee = await db.user.create({
      data: { id: randomUUID(), email: 'audit.invitee@example.test' },
    });
    try {
      const token = invitation.link.split('/invite/')[1] ?? '';
      expect((await call(invitee, 'POST', `/invitations/${token}/accept`)).status).toBe(200);
      await call(owner, 'DELETE', `/orgs/${org}/invitations/${DEMO.invitations[0].id}`);

      const events = await recent();
      expect(events.map((event) => event.action)).toEqual([
        'invitation.created',
        'member.joined',
        'invitation.revoked',
      ]);
      expect(events[0]).toMatchObject({
        actor: { id: owner.id },
        target: { type: 'invitation', id: invitation.id },
        metadata: { email: 'audit.invitee@example.test', role: 'editor' },
      });
      expect(events[1]).toMatchObject({
        actor: { id: invitee.id },
        target: { type: 'membership' },
        metadata: { userId: invitee.id, role: 'editor', invitationId: invitation.id },
      });
      // The token never reaches the log.
      expect(JSON.stringify(events)).not.toContain(token);
    } finally {
      await db.user.delete({ where: { id: invitee.id } });
    }
  });

  it('records a new organisation and changes to it', async () => {
    const created = await call(editor, 'POST', '/orgs', { name: 'Audited agency', kind: 'agency' });
    const newOrg = (created.body as { id: string }).id;
    await call(editor, 'PATCH', `/orgs/${newOrg}`, { name: 'Renamed' });
    const events = (await call(editor, 'GET', `/orgs/${newOrg}/audit-events`)).body as EventView[];
    expect(events.map((event) => [event.action, event.metadata])).toEqual([
      ['organization.updated', { changed: ['name'] }],
      ['organization.created', expect.objectContaining({ kind: 'agency' })],
    ]);
  });

  it('shows the log to admins and owners only, a page at a time', async () => {
    expect((await call(editor, 'GET', `/orgs/${org}/audit-events`)).status).toBe(403);
    expect((await call(reviewer, 'GET', `/orgs/${org}/audit-events`)).status).toBe(403);

    for (const role of ['admin', 'editor', 'admin'] as const) {
      await call(owner, 'PATCH', `/orgs/${org}/members/${editor.memberships[0].id}`, { role });
    }
    const first = (await call(owner, 'GET', `/orgs/${org}/audit-events?limit=2`))
      .body as EventView[];
    expect(first).toHaveLength(2);
    const last = first[1]?.createdAt ?? '';
    const next = (
      await call(
        owner,
        'GET',
        `/orgs/${org}/audit-events?limit=2&before=${encodeURIComponent(last)}`,
      )
    ).body as EventView[];
    expect(next[0]?.createdAt && next[0].createdAt < last).toBe(true);
    expect((await call(owner, 'GET', `/orgs/${org}/audit-events?limit=0`)).status).toBe(400);
    expect((await call(owner, 'GET', `/orgs/${org}/audit-events?before=yesterday`)).status).toBe(
      400,
    );
  });

  it('records each sign-in once, on the first request of a session', async () => {
    const signer = await testSigner();
    const auth = new SupabaseAuthenticator({ issuer: ISSUER, keys: signer.keys, db });
    const userId = randomUUID();
    const session = randomUUID();
    const token = await signer.sign({
      sub: userId,
      session_id: session,
      amr: [{ method: 'password', timestamp: 1 }],
    });
    try {
      // Two first requests at once, then another: one sign-in.
      await Promise.all([
        auth.authenticate(`Bearer ${token}`),
        auth.authenticate(`Bearer ${token}`),
      ]);
      await auth.authenticate(`Bearer ${token}`);
      // A new authenticator (another API process) does not record it again either.
      const other = new SupabaseAuthenticator({ issuer: ISSUER, keys: signer.keys, db });
      await other.authenticate(`Bearer ${token}`);
      // A new session is a new sign-in; a token without a session id records nothing.
      await auth.authenticate(
        `Bearer ${await signer.sign({ sub: userId, session_id: randomUUID(), amr: [{ method: 'otp' }] })}`,
      );
      await auth.authenticate(`Bearer ${await signer.sign({ sub: userId })}`);

      const signIns = await db.auditEvent.findMany({
        where: { action: 'auth.signed_in', actorId: userId },
        orderBy: { createdAt: 'asc' },
      });
      expect(signIns.map((event) => [event.orgId, event.actorType, event.metadata])).toEqual([
        [null, 'user', { sessionId: session, method: 'password' }],
        [null, 'user', expect.objectContaining({ method: 'otp' })],
      ]);
    } finally {
      await db.user.delete({ where: { id: userId } });
    }
  });
});
