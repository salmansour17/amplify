import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// The brand brain review (P1-08): "owner confirms or edits each section". Needs a migrated
// database at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;
const [, price] = DEMO.facts;

interface Review {
  score: number;
  sections: { section: string; filled: boolean; status: string; openQuestions?: number }[];
}

describe.skipIf(!url)('brand brain review', () => {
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
  const state = (review: unknown, section: string) =>
    (review as Review).sections.find((s) => s.section === section);

  it('shows each section and a score, with nothing confirmed yet', async () => {
    const { status, body } = await call(reviewer, 'GET', '/review');
    expect(status).toBe(200);
    const review = body as Review;
    expect(review.sections.map((s) => [s.section, s.status])).toEqual([
      ['basics', 'empty'],
      ['facts', 'unconfirmed'],
      ['audiences', 'unconfirmed'],
      ['voice', 'unconfirmed'],
      ['guardrails', 'unconfirmed'],
      ['visual', 'empty'],
      ['competitors', 'empty'],
    ]);
    // The facts have an open question, so they do not count as filled yet.
    expect(state(review, 'facts')).toMatchObject({ filled: false, openQuestions: 1 });
    // Filled: audiences, voice, guardrails. 3 of 14 points.
    expect(review.score).toBe(21);
  });

  it('lets the owner confirm a section, and an edit asks for it again', async () => {
    expect((await call(editor, 'POST', '/review/voice/confirm')).status).toBe(403);
    const confirmed = await call(owner, 'POST', '/review/voice/confirm');
    expect(confirmed.status).toBe(200);
    expect(state(confirmed.body, 'voice')?.status).toBe('confirmed');
    expect((confirmed.body as Review).score).toBe(29);

    const kit = (await call(reviewer, 'GET', '/kit')).body as Record<string, unknown>;
    await call(editor, 'PUT', '/kit', { ...kit, voice: 'Something else' });
    expect(state((await call(reviewer, 'GET', '/review')).body, 'voice')?.status).toBe('changed');
    // A change to another section leaves the voice alone.
    await call(owner, 'POST', '/review/voice/confirm');
    await call(editor, 'PUT', '/kit', { ...kit, voice: 'Something else', rules: ['New rule'] });
    expect(state((await call(reviewer, 'GET', '/review')).body, 'voice')?.status).toBe('confirmed');
    const event = await db.auditEvent.findFirst({
      where: { orgId: org, action: 'brain.section_confirmed' },
    });
    expect(event?.actorId).toBe(owner.id);
  });

  it('confirms the facts only once their questions are answered', async () => {
    const early = await call(owner, 'POST', '/review/facts/confirm');
    expect(early).toMatchObject({ status: 409, body: { code: 'questions_open' } });
    await call(editor, 'POST', `/facts/${price.id}/confirm`);
    const confirmed = await call(owner, 'POST', '/review/facts/confirm');
    expect(state(confirmed.body, 'facts')).toMatchObject({ filled: true, status: 'confirmed' });
  });

  it('can confirm an empty section, and refuses an unknown one', async () => {
    const confirmed = await call(owner, 'POST', '/review/competitors/confirm');
    expect(state(confirmed.body, 'competitors')).toMatchObject({
      filled: false,
      status: 'confirmed',
    });
    expect((await call(owner, 'POST', '/review/pricing/confirm')).status).toBe(404);
  });
});
