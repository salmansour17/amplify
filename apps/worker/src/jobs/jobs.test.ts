import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JOB_NAMES, createJobQueue } from '@amplify/db';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { WorkerModule } from '../worker.module.js';
import { HANDLERS } from './handlers.js';

// The worker takes jobs that another process sends (P0-18). The sender here is the same
// createJobQueue the API uses. Needs a migrated database at DATABASE_URL; CI provides one.
const url = process.env.DATABASE_URL;
if (!url && process.env.CI) throw new Error('DATABASE_URL must be set in CI');

describe('job handlers', () => {
  it('has a handler for every job', () => {
    expect(Object.keys(HANDLERS).sort()).toEqual([...JOB_NAMES].sort());
  });
});

describe.skipIf(!url)('the worker', () => {
  let worker: INestApplicationContext | undefined;
  const sender = createJobQueue(url ?? '');

  afterAll(async () => {
    await worker?.close();
    await sender.stop();
  });

  it('runs a job sent by another process', async () => {
    const ping = vi.spyOn(HANDLERS, 'system.ping');
    const moduleRef = await Test.createTestingModule({ imports: [WorkerModule] }).compile();
    worker = await moduleRef.init();

    await sender.start();
    const sentAt = new Date().toISOString();
    const id = await sender.send('system.ping', { sentAt });
    // Jobs other tests left waiting may run first; this one must run too.
    await expect
      .poll(() => ping.mock.calls.some(([, job]) => job.id === id), { timeout: 15_000 })
      .toBe(true);
    expect(ping).toHaveBeenCalledWith({ sentAt }, { id, name: 'system.ping' });
  });
});
