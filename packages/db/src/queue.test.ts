import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { JobPayloads } from './index.ts';
import { createDbClient, createJobQueue } from './index.ts';

// The job queue (P0-18) against a database at DATABASE_URL, as in db.test.ts.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe.skipIf(!url)('job queue', () => {
  const db = createDbClient(url ?? '');
  const queue = createJobQueue(url ?? '', { pollingIntervalSeconds: 0.5 });
  const done: { id: string; data: JobPayloads['system.ping'] }[] = [];

  beforeAll(async () => {
    await queue.start();
    await queue.work('system.ping', (data, job) => {
      done.push({ id: job.id, data });
      return Promise.resolve();
    });
  });

  afterAll(async () => {
    await queue.stop();
    await db.$disconnect();
  });

  async function ranJob(id: string) {
    await expect.poll(() => done.some((job) => job.id === id), { timeout: 10_000 }).toBe(true);
    return done.find((job) => job.id === id);
  }

  it('runs a job that was sent', async () => {
    const sentAt = new Date().toISOString();
    const id = await queue.send('system.ping', { sentAt });
    expect(await ranJob(id)).toEqual({ id, data: { sentAt } });
  });

  it('queues a job sent in a transaction only if the transaction commits', async () => {
    let rolledBack = '';
    await expect(
      db.$transaction(async (tx) => {
        rolledBack = await queue.sendInTransaction(tx, 'system.ping', { sentAt: 'rolled back' });
        throw new Error('roll back');
      }),
    ).rejects.toThrow('roll back');

    const committed = await db.$transaction((tx) =>
      queue.sendInTransaction(tx, 'system.ping', { sentAt: 'committed' }),
    );
    expect(await ranJob(committed)).toMatchObject({ data: { sentAt: 'committed' } });
    expect(rolledBack).not.toBe('');
    expect(done.some((job) => job.id === rolledBack)).toBe(false);
    const [row] = await db.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM pgboss.job WHERE id = ${rolledBack}::uuid`;
    expect(row?.count).toBe(0);
  });

  it('keeps its tables in their own schema, out of the application role reach', async () => {
    const [access] = await db.$queryRaw<{ usage: boolean }[]>`
      SELECT has_schema_privilege('amplify_app', 'pgboss', 'USAGE') AS usage`;
    expect(access?.usage).toBe(false);
  });
});
