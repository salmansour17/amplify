import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { STRATEGIST, DemoStrategist } from '../src/strategy/strategist.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Monthly plans (P1-09, P1-10): the strategist writes a draft that passes the guardrails, the
// team edits it, an admin approves it. The demo strategist stands in for Claude. Needs a migrated
// database at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;
const MONTH = '2026-12';

interface Plan {
  status: string;
  source: string;
  month: string;
  findings: { rule: string }[];
  plan: {
    goals: { goal: string; kpi: string; target: string | null }[];
    pillars: { audiences: string[] }[];
    keyDates: { date: string; source: string | null }[];
  };
}

describe.skipIf(!url)('monthly plans', () => {
  let app: INestApplication;
  let db: PrismaClient;
  let base: string;
  let authorization: (userId: string) => string;

  beforeAll(async () => {
    app = await startApp({
      imports: [AppModule],
      providers: [{ provide: STRATEGIST, useClass: DemoStrategist }],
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
    const response = await fetch(`${base}/api/orgs/${org}/brands/${cafe}/plans${path}`, {
      method,
      headers: {
        authorization: authorization(as.id),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }

  it('starts with no plan, and the strategist writes a draft that passes the guardrails', async () => {
    expect(await call(reviewer, 'GET', `/${MONTH}`)).toEqual({
      status: 200,
      body: { month: MONTH, plan: null },
    });
    expect((await call(reviewer, 'POST', `/${MONTH}/write`)).status).toBe(403);
    const written = await call(editor, 'POST', `/${MONTH}/write`);
    expect(written.status).toBe(200);
    const plan = written.body as Plan;
    expect(plan).toMatchObject({ status: 'draft', source: 'demo', month: MONTH, findings: [] });
    expect(plan.plan.pillars.flatMap((pillar) => pillar.audiences)).toContain(
      DEMO.audiences[0].name,
    );
    expect(plan.plan.keyDates.every((day) => day.source?.startsWith('https://'))).toBe(true);
    const event = await db.auditEvent.findFirst({
      where: { orgId: org, action: 'strategy_plan.written' },
      orderBy: { createdAt: 'desc' },
    });
    expect(event?.actorId).toBe(editor.id);
  });

  it('checks an edit again, and keeps the findings with the plan', async () => {
    const plan = ((await call(editor, 'POST', `/${MONTH}/write`)).body as Plan).plan;
    const edited = await call(editor, 'PATCH', `/${MONTH}`, {
      ...plan,
      goals: [{ goal: 'More visits', kpi: 'Visits', target: '5000 a month' }],
      keyDates: [{ date: '2026-12-12', name: 'Market day', angle: 'Stall', source: null }],
    });
    expect(edited.status).toBe(200);
    expect((edited.body as Plan).findings.map((finding) => finding.rule)).toEqual([
      'unsourced_date',
      'unbacked_number',
    ]);
    expect((await call(editor, 'PATCH', `/${MONTH}`, { goals: [] })).status).toBe(400);
  });

  it('lets an admin approve, which locks the plan until it is reopened', async () => {
    await call(editor, 'POST', `/${MONTH}/write`);
    expect((await call(editor, 'POST', `/${MONTH}/approve`)).status).toBe(403);
    const approved = await call(owner, 'POST', `/${MONTH}/approve`);
    expect(approved).toMatchObject({ status: 200, body: { status: 'approved' } });
    expect(await call(editor, 'POST', `/${MONTH}/write`)).toMatchObject({
      status: 409,
      body: { code: 'plan_approved' },
    });
    const plan = (approved.body as Plan).plan;
    expect((await call(editor, 'PATCH', `/${MONTH}`, plan)).status).toBe(409);
    expect(await call(owner, 'POST', `/${MONTH}/reopen`)).toMatchObject({
      status: 200,
      body: { status: 'draft' },
    });
  });

  it('refuses a month that is not YYYY-MM, and a plan that does not exist', async () => {
    expect((await call(reviewer, 'GET', '/2026-13')).status).toBe(400);
    expect((await call(owner, 'POST', `/${MONTH}/approve`)).status).toBe(404);
  });
});
