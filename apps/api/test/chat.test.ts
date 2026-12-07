import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { COFOUNDER, DemoCofounder } from '../src/chat/cofounder.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// The co-founder chat (P4-02, demo scope): answers from the brand's own data, checked by the
// guardrails. The prepared answer stands in for Claude. Needs a migrated database at DATABASE_URL.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [, , reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;

describe.skipIf(!url)('co-founder chat', () => {
  let app: INestApplication;
  let base: string;
  let authorization: (userId: string) => string;

  beforeAll(async () => {
    app = await startApp({
      imports: [AppModule],
      providers: [{ provide: COFOUNDER, useClass: DemoCofounder }],
    });
    base = await app.getUrl();
    authorization = demoFixture(app).authorization;
  });

  beforeEach(async () => {
    await seedDemo(app.get<PrismaClient>(DB));
  });

  afterAll(async () => {
    await app.close();
  });

  const ask = async (body: unknown) => {
    const response = await fetch(`${base}/api/orgs/${org}/brands/${cafe}/chat`, {
      method: 'POST',
      headers: { authorization: authorization(reviewer.id), 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };

  it('answers the latest question from the brand data, checked by the guardrails', async () => {
    const reply = await ask({ messages: [{ role: 'user', content: 'Where do we stand?' }] });
    expect(reply.status).toBe(200);
    expect(reply.body).toMatchObject({ source: 'demo', findings: [], links: ['strategy'] });
    expect(String(reply.body.answer)).toContain('خطة الشهر القادم لم تُكتب بعد');
  });

  it('needs the conversation to end with a question', async () => {
    expect((await ask({ messages: [] })).status).toBe(400);
    expect((await ask({ messages: [{ role: 'assistant', content: 'Hi' }] })).status).toBe(400);
  });
});
