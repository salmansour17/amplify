// Command line entry for the demo seed: npm run db:seed (or npm run setup).
import { createDbClient } from './index.js';
import { databaseUrl } from './local-database.js';
import { seedDemo } from './seed.js';

const db = createDbClient(databaseUrl());
try {
  const summary = await seedDemo(db);
  process.stdout.write(
    `Demo data ready: ${String(summary.organizations)} organisations, ${String(summary.brands)} brands, ` +
      `${String(summary.users)} users, ${String(summary.memberships)} memberships, ` +
      `${String(summary.invitations)} invitations.\n`,
  );
} finally {
  await db.$disconnect();
}
