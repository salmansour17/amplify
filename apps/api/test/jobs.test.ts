import type { INestApplication } from '@nestjs/common';
import type { JobQueue, PrismaClient } from '@amplify/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { JOB_QUEUE } from '../src/jobs/jobs.module.js';
import { DB } from '../src/tenancy/index.js';
import { startApp } from './isolation/setup.js';

// The API sends jobs for the worker (P0-18). apps/worker's tests run them; this checks that the
// API's queue starts with the app and that what it sends is waiting in the queue.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('job queue in the API', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp({ imports: [AppModule] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('queues a job for the worker', async () => {
    const queue = app.get<JobQueue>(JOB_QUEUE);
    const sentAt = new Date().toISOString();
    const id = await queue.send('system.ping', { sentAt });
    const [job] = await app.get<PrismaClient>(DB).$queryRaw<{ name: string; data: unknown }[]>`
      SELECT name, data FROM pgboss.job WHERE id = ${id}::uuid`;
    expect(job).toEqual({ name: 'system.ping', data: { sentAt } });
  });
});
