import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { checkOnboarding } from '@amplify/agents';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import type { SiteReader, SiteReading } from '../src/onboarding/reader.js';
import { SITE_READER } from '../src/onboarding/reader.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Onboarding from a website (P1-06, demo scope): a stand-in reader returns what a site says,
// nothing is saved until a person accepts, and accepted facts are stored unverified with their
// page. Needs a migrated database at DATABASE_URL.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [, editor, reviewer] = DEMO.users;
const org = DEMO.agency.id;
const cafe = DEMO.agency.brands[1].id;

const draft = {
  facts: [
    {
      claim: 'Weekend brunch hours',
      value: '08:00 to 23:00',
      unit: null,
      sourceUrl: 'https://example.com/contact',
    },
    { claim: 'Rating', value: '4.9', unit: null, sourceUrl: 'https://reviews.example.org/x' },
  ],
  audiences: [
    {
      name: 'Office workers',
      language: 'ar' as const,
      dialect: 'ar-JO' as const,
      register: 'casual' as const,
      platforms: ['instagram' as const],
      toneNotes: 'Short and warm',
    },
  ],
  voice: 'Friendly and plain.',
};

class FakeReader implements SiteReader {
  read(site: string): Promise<SiteReading | null> {
    if (site.includes('unreadable')) return Promise.resolve(null);
    return Promise.resolve({ ...draft, url: site, findings: checkOnboarding(draft, site) });
  }
}

describe.skipIf(!url)('onboarding from a website', () => {
  let app: INestApplication;
  let db: PrismaClient;
  let base: string;
  let authorization: (userId: string) => string;

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] }, undefined, [
      { provide: SITE_READER, useValue: new FakeReader() },
    ]);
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

  const post = async (as: { id: string }, path: string, body: unknown) => {
    const response = await fetch(`${base}/api/orgs/${org}/brands/${cafe}/onboarding/${path}`, {
      method: 'POST',
      headers: { authorization: authorization(as.id), 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };

  it('reads a site and flags a fact from another site, saving nothing', async () => {
    const before = await db.fact.count({ where: { brandId: cafe } });
    expect((await post(reviewer, 'read', { url: 'https://example.com' })).status).toBe(403);
    expect((await post(editor, 'read', { url: 'not a site' })).status).toBe(400);
    const reading = await post(editor, 'read', { url: 'https://www.example.com' });
    expect(reading.status).toBe(200);
    expect(reading.body.findings).toEqual([
      { rule: 'source_off_site', path: 'facts.1', detail: 'https://reviews.example.org/x' },
    ]);
    expect(await db.fact.count({ where: { brandId: cafe } })).toBe(before);
    expect(await post(editor, 'read', { url: 'https://unreadable.example' })).toMatchObject({
      status: 409,
      body: { code: 'site_unreadable' },
    });
  });

  it('adds the ticked facts unverified and the ticked audiences', async () => {
    const accepted = await post(editor, 'accept', {
      facts: [draft.facts[0]],
      audiences: draft.audiences,
    });
    expect(accepted.status).toBe(200);
    const fact = await db.fact.findFirstOrThrow({
      where: { brandId: cafe, claim: 'Weekend brunch hours' },
    });
    expect(fact).toMatchObject({
      source: 'website',
      sourceDetail: 'https://example.com/contact',
      verifiedAt: null,
    });
    expect(await db.audience.count({ where: { brandId: cafe, name: 'Office workers' } })).toBe(1);
    expect((await post(editor, 'accept', { facts: [], audiences: [] })).status).toBe(400);
    expect(
      (
        await post(editor, 'accept', {
          facts: [],
          audiences: [{ ...draft.audiences[0], dialect: 'en-GB' }],
        })
      ).status,
    ).toBe(400);
  });
});
