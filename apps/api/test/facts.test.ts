import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo, withTenant } from '@amplify/db';
import { brands } from '@amplify/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// The facts ledger (P1-02): facts expire and resurface as questions. Needs a migrated database
// at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;
const [hours, price] = DEMO.facts;
const DAY = 24 * 60 * 60 * 1000;

interface FactView {
  id: string;
  claim: string;
  value: string;
  unit: string | null;
  status: string;
  verifiedBy: string | null;
  verifiedAt: string | null;
  expiresAt: string | null;
}

describe.skipIf(!url)('facts ledger', () => {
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
    const response = await fetch(`${base}/api/orgs/${org}/brands/${cafe}${path}`, {
      method,
      headers: {
        authorization: authorization(as.id),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }

  it('shows each fact with its status: checked, or past its check date', async () => {
    const { status, body } = await call(reviewer, 'GET', '/facts');
    expect(status).toBe(200);
    const byId = new Map((body as FactView[]).map((fact) => [fact.id, fact]));
    expect(byId.get(hours.id)).toMatchObject({ claim: 'Opening hours', status: 'verified' });
    expect(byId.get(price.id)).toMatchObject({ unit: 'JOD', status: 'expired' });
  });

  it('turns an expired fact into a question, and confirming it answers the question', async () => {
    const before = await call(reviewer, 'GET', '/questions');
    expect(before.body).toEqual([
      { reason: 'expired', fact: expect.objectContaining({ id: price.id }) as unknown },
    ]);

    expect((await call(reviewer, 'POST', `/facts/${price.id}/confirm`)).status).toBe(403);
    const confirmed = await call(editor, 'POST', `/facts/${price.id}/confirm`);
    expect(confirmed.status).toBe(200);
    const fact = confirmed.body as FactView;
    expect(fact).toMatchObject({ status: 'verified', verifiedBy: editor.id });
    // Confirmed for the same 90 days it was good for before.
    const days = (Date.parse(fact.expiresAt ?? '') - Date.parse(fact.verifiedAt ?? '')) / DAY;
    expect(days).toBe(90);
    expect((await call(reviewer, 'GET', '/questions')).body).toEqual([]);
  });

  it('adds a fact verified by the person who adds it, good for 90 days unless told', async () => {
    const added = await call(editor, 'POST', '/facts', {
      claim: '  Branches ',
      value: '2',
      sourceDetail: 'Owner, by phone',
    });
    expect(added.status).toBe(201);
    expect(added.body).toMatchObject({
      claim: 'Branches',
      value: '2',
      unit: null,
      source: 'team',
      status: 'verified',
      verifiedBy: editor.id,
    });
    const timeless = await call(editor, 'POST', '/facts', {
      claim: 'Founded',
      value: '2019',
      expiresInDays: null,
    });
    expect(timeless.body).toMatchObject({ expiresAt: null, status: 'verified' });
    const event = await db.auditEvent.findFirst({
      where: { orgId: org, action: 'fact.added', targetId: (added.body as FactView).id },
    });
    expect(event?.actorId).toBe(editor.id);
  });

  it('refuses facts with no claim or value, or an expiry beyond two years', async () => {
    for (const body of [
      { claim: '', value: '1' },
      { claim: 'A', value: '  ' },
      { claim: 'A', value: '1', expiresInDays: 731 },
      { claim: 'A', value: '1', source: 'rumour' },
    ]) {
      expect((await call(editor, 'POST', '/facts', body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('corrects a fact and verifies it again; a retired fact leaves the list and the questions', async () => {
    const corrected = await call(owner, 'PATCH', `/facts/${price.id}`, { value: '2.75' });
    expect(corrected.body).toMatchObject({
      value: '2.75',
      status: 'verified',
      verifiedBy: owner.id,
    });

    const retired = await call(editor, 'POST', `/facts/${hours.id}/retire`);
    expect(retired.body).toMatchObject({ status: 'retired' });
    const active = (await call(reviewer, 'GET', '/facts')).body as FactView[];
    expect(active.map((fact) => fact.id)).not.toContain(hours.id);
    const all = (await call(reviewer, 'GET', '/facts?retired=true')).body as FactView[];
    expect(all.map((fact) => fact.id)).toContain(hours.id);
    expect((await call(editor, 'PATCH', `/facts/${hours.id}`, { value: 'x' })).status).toBe(409);
  });

  it('gives agents only verified, unexpired facts; found facts wait as questions', async () => {
    const tenant = { orgId: org, userId: owner.id };
    const proposed = await withTenant(db, tenant, (tx) =>
      brands.proposeFact(tx, org, cafe, {
        claim: 'Seats',
        value: '40',
        source: 'website',
        sourceDetail: 'https://cafe.example/about',
      }),
    );
    expect(proposed.status).toBe('unverified');
    const usable = await withTenant(db, tenant, (tx) => brands.usableFacts(tx, org, cafe));
    expect(usable.map((fact) => fact.id)).toEqual([hours.id]);
    const questions = (await call(reviewer, 'GET', '/questions')).body as {
      reason: string;
      fact: { id: string };
    }[];
    expect(questions.map((question) => [question.reason, question.fact.id])).toEqual([
      ['expired', price.id],
      ['unverified', proposed.id],
    ]);
  });

  it("answers 404 for a fact through another of the organisation's brands", async () => {
    const balesh = DEMO.agency.brands[0].id;
    const response = await fetch(
      `${base}/api/orgs/${org}/brands/${balesh}/facts/${price.id}/confirm`,
      { method: 'POST', headers: { authorization: authorization(editor.id) } },
    );
    expect(response.status).toBe(404);
  });
});
