import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { checkIsolation, listRoutes } from './isolation/harness.js';
import { demoFixture, startApp } from './isolation/setup.js';

// Every endpoint of the real API, called as a user of another organisation (P0-13, ADR 4).
// Needs a migrated database at DATABASE_URL; CI provides one and the test is required there.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('tenant isolation of the API', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('gives every route a scope', () => {
    const routes = listRoutes(app);
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.map((route) => `${route.method} ${route.path} ${route.scope}`)).toContain(
      'GET /api/health public',
    );
  });

  // Restores the demo data twice per route, so it takes longer as routes are added.
  it(
    'answers 404 to another organisation on every organisation route',
    { timeout: 180_000 },
    async () => {
      expect(await checkIsolation(app, demoFixture(app))).toEqual([]);
    },
  );
});
