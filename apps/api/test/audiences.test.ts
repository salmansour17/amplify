import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Audiences (P1-03): "cannot save without language and dialect". Needs a migrated database at
// DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;
const [students, visitors] = DEMO.audiences;

interface AudienceView {
  id: string;
  name: string;
  language: string;
  dialect: string;
  register: string;
  platforms: string[];
  toneNotes: string | null;
  examplePosts: string[];
  archived: boolean;
}

describe.skipIf(!url)('audiences', () => {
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
    const response = await fetch(`${base}/api/orgs/${org}/brands/${cafe}/audiences${path}`, {
      method,
      headers: {
        authorization: authorization(as.id),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }

  it("lists a brand's audiences, each with its own dialect", async () => {
    const { status, body } = await call(reviewer, 'GET', '');
    expect(status).toBe(200);
    expect((body as AudienceView[]).map((a) => [a.id, a.dialect])).toEqual([
      [students.id, 'ar-JO'],
      [visitors.id, 'ar-EG'],
    ]);
  });

  it('cannot save an audience without a language and a dialect of that language', async () => {
    for (const body of [
      { name: 'Parents' },
      { name: 'Parents', language: 'ar' },
      { name: 'Parents', dialect: 'ar-JO' },
      { name: 'Parents', language: 'ar', dialect: 'en-US' },
      { name: 'Parents', language: 'en', dialect: 'ar-EG' },
      { name: 'Parents', language: 'fr', dialect: 'fr-FR' },
    ]) {
      expect((await call(editor, 'POST', '', body)).status, JSON.stringify(body)).toBe(400);
    }
    // A dialect alone must fit the language the audience already has.
    expect((await call(editor, 'PATCH', `/${students.id}`, { dialect: 'en-GB' })).status).toBe(400);
    expect((await call(editor, 'PATCH', `/${students.id}`, { language: 'en' })).status).toBe(400);
  });

  it('adds an audience with its register, platforms, tone notes and example posts', async () => {
    expect((await call(reviewer, 'POST', '', {})).status).toBe(403);
    const created = await call(editor, 'POST', '', {
      name: ' Office workers ',
      language: 'en',
      dialect: 'en-GB',
      register: 'formal',
      platforms: ['linkedin', 'email'],
      toneNotes: 'Short and practical.',
      examplePosts: ['Your morning coffee, ready when you are.'],
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: 'Office workers',
      language: 'en',
      dialect: 'en-GB',
      register: 'formal',
      platforms: ['linkedin', 'email'],
      archived: false,
    });
    const event = await db.auditEvent.findFirst({
      where: {
        orgId: org,
        action: 'audience.created',
        targetId: (created.body as AudienceView).id,
      },
    });
    expect(event?.actorId).toBe(editor.id);
  });

  it('changes the language together with a dialect, then archives and restores', async () => {
    const changed = await call(editor, 'PATCH', `/${visitors.id}`, {
      language: 'en',
      dialect: 'en-US',
      toneNotes: null,
    });
    expect(changed.body).toMatchObject({ language: 'en', dialect: 'en-US', toneNotes: null });

    expect((await call(editor, 'POST', `/${students.id}/archive`)).body).toMatchObject({
      archived: true,
    });
    const active = (await call(reviewer, 'GET', '')).body as AudienceView[];
    expect(active.map((a) => a.id)).toEqual([visitors.id]);
    const all = (await call(reviewer, 'GET', '?archived=true')).body as AudienceView[];
    expect(all.map((a) => a.id)).toContain(students.id);
    expect((await call(editor, 'POST', `/${students.id}/restore`)).body).toMatchObject({
      archived: false,
    });
  });

  it("answers 404 for an audience through another of the organisation's brands", async () => {
    const balesh = DEMO.agency.brands[0].id;
    const response = await fetch(
      `${base}/api/orgs/${org}/brands/${balesh}/audiences/${students.id}`,
      { headers: { authorization: authorization(reviewer.id) } },
    );
    expect(response.status).toBe(404);
  });
});
