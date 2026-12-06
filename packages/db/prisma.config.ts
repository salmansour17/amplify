import { defineConfig } from 'prisma/config';
import { databaseUrl } from './src/local-database.ts';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  // prisma migrate reset reapplies the migrations, then runs the demo seed (needs a build first).
  migrations: { path: 'prisma/migrations', seed: 'node dist/seed-cli.js' },
  datasource: { url: databaseUrl() },
});
