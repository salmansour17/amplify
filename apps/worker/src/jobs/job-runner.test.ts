import { currentContext } from '@amplify/shared/server';
import { describe, expect, it, vi } from 'vitest';
import { observed } from './job-runner.js';

const job = { id: 'job-1', name: 'system.ping' as const };
const data = { sentAt: new Date(0).toISOString() };

describe('observed job handlers (P0-21)', () => {
  it('runs the handler inside its job context', async () => {
    let seen = {};
    const handler = observed(
      () => {
        seen = currentContext();
        return Promise.resolve();
      },
      { error: vi.fn() },
    );
    await handler(data, job);
    expect(seen).toEqual({ jobId: 'job-1', jobName: 'system.ping' });
    expect(currentContext()).toEqual({});
  });

  it('logs a failure with the job and throws it again so the queue retries', async () => {
    const logger = { error: vi.fn() };
    const failure = new Error('Broke');
    const handler = observed(() => Promise.reject(failure), logger);
    await expect(handler(data, job)).rejects.toBe(failure);
    expect(logger.error).toHaveBeenCalledWith(
      'system.ping job-1 failed: Broke',
      expect.stringContaining('Error: Broke'),
    );
  });
});
