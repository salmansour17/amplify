import type { INestApplication } from '@nestjs/common';
import type { PrismaClient } from '@amplify/db';
import { DEMO, seedDemo } from '@amplify/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DB } from '../src/tenancy/index.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Brands (P1-01): an agency user moves between its clients' brands. Needs a migrated database
// at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

const [owner, editor, reviewer, businessOwner] = DEMO.users;
const agency = DEMO.agency.id;
const business = DEMO.business.id;

interface BrandView {
  id: string;
  name: string;
  locale: string;
  website: string | null;
  archived: boolean;
}

describe.skipIf(!url)('brands', () => {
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
    // Brands made by earlier tests go, so each test starts from the demo brands.
    await db.brand.deleteMany({
      where: {
        orgId: { in: [agency, business] },
        id: { notIn: [...DEMO.agency.brands, ...DEMO.business.brands].map((brand) => brand.id) },
      },
    });
    await seedDemo(db);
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
    return { status: response.status, body: await response.json() };
  }

  it('lists the active brands to everyone in the organisation, by name', async () => {
    const { status, body } = await call(reviewer, 'GET', `/orgs/${agency}/brands`);
    expect(status).toBe(200);
    expect((body as BrandView[]).map((brand) => brand.name)).toEqual(
      DEMO.agency.brands.map((brand) => brand.name).sort((a, b) => a.localeCompare(b)),
    );
  });

  it('lets an editor add a brand, which speaks the organisation language by default', async () => {
    expect(
      (await call(reviewer, 'POST', `/orgs/${agency}/brands`, { name: 'Client C' })).status,
    ).toBe(403);
    const created = await call(editor, 'POST', `/orgs/${agency}/brands`, {
      name: '  Client C ',
      website: 'https://client-c.example',
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: 'Client C',
      locale: DEMO.agency.locale,
      website: 'https://client-c.example',
      archived: false,
    });
    const event = await db.auditEvent.findFirst({
      where: { orgId: agency, action: 'brand.created', targetId: (created.body as BrandView).id },
    });
    expect(event?.actorId).toBe(editor.id);
  });

  it('refuses a website that is not http or https, and an empty name', async () => {
    for (const body of [
      { name: 'X', website: 'javascript:alert(1)' },
      { name: 'X', website: 'not a url' },
      { name: '   ' },
      { name: 'X', extra: true },
    ]) {
      const response = await call(editor, 'POST', `/orgs/${agency}/brands`, body);
      expect(response.status, JSON.stringify(body)).toBe(400);
    }
  });

  it('renames a brand and removes its website with an empty one', async () => {
    const [brand] = DEMO.agency.brands;
    const renamed = await call(editor, 'PATCH', `/orgs/${agency}/brands/${brand.id}`, {
      name: 'Renamed',
      website: '',
    });
    expect(renamed).toMatchObject({ status: 200, body: { name: 'Renamed', website: null } });
    expect((await call(editor, 'PATCH', `/orgs/${agency}/brands/${brand.id}`, {})).status).toBe(
      400,
    );
  });

  it('lets an admin archive and restore; archived brands leave the list', async () => {
    const [brand] = DEMO.agency.brands;
    expect((await call(editor, 'POST', `/orgs/${agency}/brands/${brand.id}/archive`)).status).toBe(
      403,
    );
    const archived = await call(owner, 'POST', `/orgs/${agency}/brands/${brand.id}/archive`);
    expect(archived).toMatchObject({ status: 200, body: { archived: true } });
    const active = (await call(owner, 'GET', `/orgs/${agency}/brands`)).body as BrandView[];
    expect(active.map((item) => item.id)).not.toContain(brand.id);
    const all = (await call(owner, 'GET', `/orgs/${agency}/brands?archived=true`))
      .body as BrandView[];
    expect(all.at(-1)).toMatchObject({ id: brand.id, archived: true });
    const restored = await call(owner, 'POST', `/orgs/${agency}/brands/${brand.id}/restore`);
    expect(restored).toMatchObject({ status: 200, body: { archived: false } });
  });

  it('gives a business one active brand', async () => {
    const second = await call(businessOwner, 'POST', `/orgs/${business}/brands`, {
      name: 'Second',
    });
    expect(second).toMatchObject({ status: 409, body: { code: 'brand_limit' } });
  });

  it('answers 404 for a brand id that is not a UUID or not in this organisation', async () => {
    expect((await call(owner, 'GET', `/orgs/${agency}/brands/not-a-uuid`)).status).toBe(404);
    const [theirs] = DEMO.business.brands;
    expect((await call(owner, 'GET', `/orgs/${agency}/brands/${theirs.id}`)).status).toBe(404);
  });
});
