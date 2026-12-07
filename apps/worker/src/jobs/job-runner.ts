import type { OnApplicationBootstrap } from '@nestjs/common';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { JobHandler, JobName, JobQueue } from '@amplify/db';
import { JOB_NAMES } from '@amplify/db';
import { reportError, runWithContext } from '@amplify/shared/server';
import { HANDLERS } from './handlers.js';
import { JOB_QUEUE } from './queue.js';

/** Starts the queue when the worker starts and takes every kind of job with its handler. */
@Injectable()
export class JobRunner implements OnApplicationBootstrap {
  private readonly logger = new Logger('Jobs');

  constructor(@Inject(JOB_QUEUE) private readonly queue: JobQueue) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.start();
    for (const name of JOB_NAMES) await this.register(name, HANDLERS[name]);
    this.logger.log(`Taking jobs: ${JOB_NAMES.join(', ')}`);
  }

  private async register<N extends JobName>(name: N, handler: JobHandler<N>): Promise<void> {
    await this.queue.work(name, observed(handler, this.logger));
  }
}

/**
 * Runs a handler inside its job's context, so its log lines carry the job id (P0-21). A failure
 * is logged and reported to Sentry with the job id, then thrown again so the queue retries it.
 */
export function observed<N extends JobName>(
  handler: JobHandler<N>,
  logger: Pick<Logger, 'error'>,
): JobHandler<N> {
  return (data, job) =>
    runWithContext({ jobId: job.id, jobName: job.name }, async () => {
      try {
        await handler(data, job);
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        logger.error(`${job.name} ${job.id} failed: ${failure.message}`, failure.stack);
        reportError(failure);
        throw error;
      }
    });
}
