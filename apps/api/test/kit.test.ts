import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// The brand kit (P1-04): "shown to every agent". Needs a migrated database at DATABASE_URL; CI
// provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;
const balesh = DEMO.agency.brands[0].id;

describe.skipIf(!url)('brand kit', () => {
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

  async function call(
    as: { id: string },
    method: string,
    path: string,
    body?: unknown,
    brand: string = cafe,
  ) {
    const response = await fetch(`${base}/api/orgs/${org}/brands/${brand}${path}`, {
      method,
      headers: {
        authorization: authorization(as.id),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }

  it('starts empty, and an editor saves the whole kit', async () => {
    const empty = await call(reviewer, 'GET', '/kit', undefined, balesh);
    expect(empty.body).toMatchObject({ voice: null, bannedPhrases: [], competitors: [] });

    expect((await call(reviewer, 'PUT', '/kit', {}, balesh)).status).toBe(403);
    const saved = await call(
      editor,
      'PUT',
      '/kit',
      {
        voice: ' Playful ',
        voiceDo: ['Jokes', '', 'Jokes'],
        bannedPhrases: ['cheap'],
        hashtagLimit: 5,
        colors: ['#ff6600'],
        competitors: [{ name: 'Other startup', website: '', notes: 'Bigger budget' }],
      },
      balesh,
    );
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({
      voice: 'Playful',
      voiceDo: ['Jokes'],
      voiceDont: [],
      bannedPhrases: ['cheap'],
      rules: [],
      hashtagLimit: 5,
      colors: ['#FF6600'],
      fonts: [],
      imageStyle: null,
      competitors: [{ name: 'Other startup', website: null, notes: 'Bigger budget' }],
    });
    const event = await db.auditEvent.findFirst({
      where: { orgId: org, action: 'brand_kit.updated', targetId: balesh },
    });
    expect(event?.actorId).toBe(editor.id);
  });

  it('refuses a kit that breaks its limits', async () => {
    for (const body of [
      { colors: ['orange'] },
      { hashtagLimit: 31 },
      { competitors: [{ name: '' }] },
      { competitors: [{ name: 'A', website: 'javascript:alert(1)' }] },
      { voice: 'x'.repeat(2001) },
      { unknown: true },
    ]) {
      expect((await call(editor, 'PUT', '/kit', body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('shows the text every agent reads: kit, audiences and only usable facts', async () => {
    const { status, body } = await call(reviewer, 'GET', '/context');
    expect(status).toBe(200);
    const { text } = body as { text: string };
    expect(text).toContain('You are working for the brand "Example café"');
    expect(text).toContain('- best in town');
    expect(text).toContain('Most hashtags per post: 3');
    expect(text).toContain('University students nearby: ar, dialect ar-JO, casual register');
    expect(text).toContain('Opening hours: 8:00 to 22:00');
    // The flat white price is past its check date, so no agent sees it.
    expect(text).not.toContain('flat white');
  });
});
