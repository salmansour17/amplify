// npm run db:check: checks that the database at DATABASE_URL can run the app (P0-19).
import { checkDatabase } from './check-database.js';
import { createDbClient } from './index.js';
import { databaseUrl } from './local-database.js';

const db = createDbClient(databaseUrl());
try {
  const problems = await checkDatabase(db);
  if (problems.length > 0) {
    process.stderr.write(`The database is not ready:\n${problems.map((p) => `- ${p}\n`).join('')}`);
    process.exitCode = 1;
  } else {
    process.stdout.write('The database is ready: system paths, amplify_app and the job queue.\n');
  }
} finally {
  await db.$disconnect();
}
