import { afterAll, describe, expect, it } from 'vitest';
import { checkDatabase, createDbClient } from './index.ts';

// The readiness check behind npm run db:check (P0-19), on the migrated test database.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('database readiness check', () => {
  const db = createDbClient(url ?? '');

  afterAll(async () => {
    await db.$disconnect();
  });

  it('passes a migrated database reached as its owner', async () => {
    expect(await checkDatabase(db)).toEqual([]);
  });
});
