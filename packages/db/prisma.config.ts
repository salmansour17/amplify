import { defineConfig } from 'prisma/config';

// The local database from docker-compose.yml. Set DATABASE_URL to use another one.
const LOCAL_DATABASE_URL = 'postgresql://amplify:amplify@localhost:5432/amplify';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? LOCAL_DATABASE_URL },
});
