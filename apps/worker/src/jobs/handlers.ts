import { Logger } from '@nestjs/common';
import type { JobHandler, JobName } from '@amplify/db';

const logger = new Logger('Jobs');

/**
 * The handler for every job in JobPayloads. The type makes a missing handler a compile error, and
 * a test checks the list against JOB_NAMES. Handlers that throw are retried by the queue.
 */
export const HANDLERS: { [N in JobName]: JobHandler<N> } = {
  'system.ping': (data, job) => {
    const waited = Date.now() - new Date(data.sentAt).getTime();
    logger.log(`Ran ${job.name} ${job.id}, sent ${String(Math.max(waited, 0))} ms earlier`);
    return Promise.resolve();
  },
};
