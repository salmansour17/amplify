import type { OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { Global, Inject, Injectable, Module } from '@nestjs/common';
import type { JobQueue } from '@amplify/db';
import { createJobQueue, databaseUrl } from '@amplify/db';

/** Injection token for the job queue. The API only sends; the worker runs the jobs (P0-18). */
export const JOB_QUEUE = Symbol('JOB_QUEUE');

/** Starts the queue with the API and stops it with the API. */
@Injectable()
export class JobQueueLifecycle implements OnModuleInit, OnApplicationShutdown {
  constructor(@Inject(JOB_QUEUE) private readonly queue: JobQueue) {}

  async onModuleInit(): Promise<void> {
    await this.queue.start();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.queue.stop();
  }
}

@Global()
@Module({
  providers: [
    { provide: JOB_QUEUE, useFactory: () => createJobQueue(databaseUrl(), { role: 'sender' }) },
    JobQueueLifecycle,
  ],
  exports: [JOB_QUEUE],
})
export class JobsModule {}
