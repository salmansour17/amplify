import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { CYCLE_AGENTS, DemoCycleAgents } from '../src/cycles/cycle-agents.js';
import { STRATEGIST, DemoStrategist } from '../src/strategy/strategist.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// The weekly cycle end to end (Phase 2, demo scope): approved plan, ideas with the critic's
// review, gate 1, drafts through the guardrails, gate 2, the calendar and Today. The demo
// writers stand in for Claude. Needs a migrated database at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;

interface Cycle {
  id: string;
  state: string;
  source: string;
  weekStart: string;
  ideas: { id: string; selected: boolean; review: { recommended: boolean } }[];
  content: {
    id: string;
    caption: string;
    status: string;
    scheduledFor: string | null;
    findings: { rule: string; detail: string }[];
  }[];
}

describe.skipIf(!url)('weekly cycles', () => {
  let app: INestApplication;
  let db: PrismaClient;
  let base: string;
  let authorization: (userId: string) => string;

  beforeAll(async () => {
    app = await startApp({
      imports: [AppModule],
      providers: [
        { provide: STRATEGIST, useClass: DemoStrategist },
        { provide: CYCLE_AGENTS, useClass: DemoCycleAgents },
      ],
    });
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
    return { status: response.status, body: await response.json() };
  }
  const brand = (path: string) => `/brands/${cafe}${path}`;

  async function approvedPlan() {
    const { month } = (await call(reviewer, 'GET', brand('/plans'))).body as { month: string };
    await call(editor, 'POST', brand(`/plans/${month}/write`));
    await call(owner, 'POST', brand(`/plans/${month}/approve`));
  }

  it('needs an approved plan before a cycle can start', async () => {
    expect(await call(editor, 'POST', brand('/cycles'))).toMatchObject({
      status: 409,
      body: { code: 'no_approved_plan' },
    });
  });

  it('runs a cycle through both gates onto the calendar', async () => {
    await approvedPlan();
    expect((await call(reviewer, 'POST', brand('/cycles'))).status).toBe(403);
    const started = await call(editor, 'POST', brand('/cycles'));
    expect(started.status).toBe(200);
    const cycle = started.body as Cycle;
    expect(cycle).toMatchObject({ state: 'awaiting_idea_approval', source: 'demo' });
    expect(new Date(cycle.weekStart).getUTCDay()).toBe(0);
    expect(cycle.ideas).toHaveLength(6);
    expect(cycle.ideas.filter((idea) => idea.selected)).toEqual(
      cycle.ideas.filter((idea) => idea.review.recommended),
    );
    // Starting again returns the same week's cycle.
    expect(((await call(editor, 'POST', brand('/cycles'))).body as Cycle).id).toBe(cycle.id);

    // Gate 1.
    const chosen = cycle.ideas.slice(0, 3).map((idea) => idea.id);
    expect(
      (await call(editor, 'POST', brand(`/cycles/${cycle.id}/ideas/approve`), { ideaIds: chosen }))
        .status,
    ).toBe(403);
    const drafted = await call(owner, 'POST', brand(`/cycles/${cycle.id}/ideas/approve`), {
      ideaIds: chosen,
    });
    expect(drafted.status).toBe(200);
    const atGate2 = drafted.body as Cycle;
    expect(atGate2.state).toBe('awaiting_draft_approval');
    expect(atGate2.content).toHaveLength(3);
    expect(atGate2.content.every((post) => post.findings.length === 0)).toBe(true);

    // An edit is checked by the guardrails again.
    const [first] = atGate2.content;
    const edited = await call(
      editor,
      'PATCH',
      brand(`/cycles/${cycle.id}/content/${first?.id ?? ''}`),
      {
        caption: 'The best in town, now 30% off',
      },
    );
    expect((edited.body as Cycle['content'][number]).findings).toEqual([
      { rule: 'banned_phrase', detail: 'best in town' },
      { rule: 'unbacked_number', detail: '30' },
    ]);

    // Gate 2.
    const done = await call(owner, 'POST', brand(`/cycles/${cycle.id}/drafts/approve`));
    expect(done.status).toBe(200);
    const scheduled = done.body as Cycle;
    expect(scheduled.state).toBe('scheduled');
    expect(scheduled.content.every((post) => post.status === 'approved' && post.scheduledFor)).toBe(
      true,
    );
    expect(
      (await call(owner, 'POST', brand(`/cycles/${cycle.id}/drafts/approve`))).body,
    ).toMatchObject({ code: 'wrong_state' });

    const calendar = await call(reviewer, 'GET', brand(`/calendar?from=${cycle.weekStart}`));
    expect((calendar.body as { posts: unknown[] }).posts).toHaveLength(3);
    expect((await call(reviewer, 'GET', brand('/calendar?from=nope'))).status).toBe(400);

    // Assisted publishing: a person posts it and marks it as posted.
    const post = scheduled.content[0]?.id ?? '';
    expect((await call(reviewer, 'POST', brand(`/content/${post}/posted`))).status).toBe(403);
    expect(
      (await call(editor, 'POST', brand(`/content/${post}/posted`), { url: 'not a url' })).status,
    ).toBe(400);
    const posted = await call(editor, 'POST', brand(`/content/${post}/posted`), {
      url: 'https://www.instagram.com/p/example',
    });
    expect(posted.body).toMatchObject({
      status: 'posted',
      postUrl: 'https://www.instagram.com/p/example',
    });
    expect((await call(editor, 'POST', brand(`/content/${post}/posted`))).body).toMatchObject({
      code: 'content_posted',
    });
    const after = await call(reviewer, 'GET', brand(`/calendar?from=${cycle.weekStart}`));
    expect(
      (after.body as { posts: { status: string }[] }).posts.map((item) => item.status).sort(),
    ).toEqual(['approved', 'approved', 'posted']);

    const events = await db.auditEvent.findMany({
      where: { orgId: org, targetId: cycle.id },
      orderBy: { createdAt: 'asc' },
    });
    expect(events.map((event) => event.action)).toEqual([
      'cycle.started',
      'cycle.ideas_approved',
      'cycle.drafts_approved',
    ]);
  });

  it('writes new ideas on request at gate 1', async () => {
    await approvedPlan();
    const cycle = (await call(editor, 'POST', brand('/cycles'))).body as Cycle;
    const again = await call(editor, 'POST', brand(`/cycles/${cycle.id}/ideas/rewrite`));
    expect(again.status).toBe(200);
    expect((again.body as Cycle).ideas.map((idea) => idea.id)).not.toEqual(
      cycle.ideas.map((idea) => idea.id),
    );
    expect(
      (
        await call(owner, 'POST', brand(`/cycles/${cycle.id}/ideas/approve`), {
          ideaIds: [cycle.ideas[0]?.id],
        })
      ).status,
    ).toBe(400);
  });

  it('shows what waits on a person on Today', async () => {
    const before = (await call(reviewer, 'GET', '/today')).body as {
      decisions: { kind: string; brandId: string }[];
    };
    expect(before.decisions).toContainEqual(
      expect.objectContaining({ kind: 'plan_to_write', brandId: cafe }),
    );
    await approvedPlan();
    await call(editor, 'POST', brand('/cycles'));
    const after = (await call(reviewer, 'GET', '/today')).body as {
      decisions: { kind: string; brandId: string }[];
    };
    expect(after.decisions).toContainEqual(
      expect.objectContaining({ kind: 'ideas_to_approve', brandId: cafe }),
    );
    expect(after.decisions).not.toContainEqual(
      expect.objectContaining({ kind: 'plan_to_write', brandId: cafe }),
    );
  });

  it('lists the approvals waiting, the posts to post and the posts posted (P3-02)', async () => {
    type Inbox = {
      waiting: { kind: string; brandId: string; items: number; flagged: number }[];
      toPost: { id: string }[];
      posted: { id: string }[];
    };
    const { month } = (await call(reviewer, 'GET', brand('/plans'))).body as { month: string };
    await call(editor, 'POST', brand(`/plans/${month}/write`));
    expect(((await call(reviewer, 'GET', '/approvals')).body as Inbox).waiting).toContainEqual({
      kind: 'plan_to_approve',
      brandId: cafe,
      brandName: 'Example café',
      month,
      items: 1,
      flagged: 0,
    });
    await call(owner, 'POST', brand(`/plans/${month}/approve`));
    const cycle = (await call(editor, 'POST', brand('/cycles'))).body as Cycle;
    const chosen = cycle.ideas.slice(0, 2).map((idea) => idea.id);
    await call(owner, 'POST', brand(`/cycles/${cycle.id}/ideas/approve`), { ideaIds: chosen });
    expect(((await call(reviewer, 'GET', '/approvals')).body as Inbox).waiting).toContainEqual(
      expect.objectContaining({ kind: 'drafts_to_approve', brandId: cafe, items: 2, flagged: 0 }),
    );
    const done = (await call(owner, 'POST', brand(`/cycles/${cycle.id}/drafts/approve`)))
      .body as Cycle;
    const first = done.content[0]?.id ?? '';
    await call(editor, 'POST', brand(`/content/${first}/posted`));
    const inbox = (await call(reviewer, 'GET', '/approvals')).body as Inbox;
    expect(inbox.waiting.filter((item) => item.brandId === cafe)).toEqual([]);
    expect(inbox.toPost).toHaveLength(1);
    expect(inbox.posted.map((post) => post.id)).toEqual([first]);
  });
});
