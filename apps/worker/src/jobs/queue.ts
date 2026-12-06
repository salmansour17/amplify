import type { OnApplicationShutdown } from '@nestjs/common';
import { Inject, Injectable } from '@nestjs/common';
import type { JobQueue } from '@amplify/db';
import { createJobQueue, databaseUrl } from '@amplify/db';

/** Injection token for the job queue (P0-18). */
export const JOB_QUEUE = Symbol('JOB_QUEUE');

export const jobQueueProvider = {
  provide: JOB_QUEUE,
  useFactory: (): JobQueue => createJobQueue(databaseUrl()),
};

/** Stops taking jobs, and lets running ones finish, when the worker stops. */
@Injectable()
export class JobQueueShutdown implements OnApplicationShutdown {
  constructor(@Inject(JOB_QUEUE) private readonly queue: JobQueue) {}

  async onApplicationShutdown(): Promise<void> {
    await this.queue.stop();
  }
}
