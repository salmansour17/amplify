import { Module } from '@nestjs/common';
import { JobRunner } from './jobs/job-runner.js';
import { JOB_QUEUE, JobQueueShutdown, jobQueueProvider } from './jobs/queue.js';

/** The worker: takes jobs from the queue (P0-18). Schedulers join it later. */
@Module({
  providers: [jobQueueProvider, JobQueueShutdown, JobRunner],
  exports: [JOB_QUEUE],
})
export class WorkerModule {}
