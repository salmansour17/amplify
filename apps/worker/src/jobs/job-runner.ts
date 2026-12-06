import type { OnApplicationBootstrap } from '@nestjs/common';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { JobHandler, JobName, JobQueue } from '@amplify/db';
import { JOB_NAMES } from '@amplify/db';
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
    await this.queue.work(name, handler);
  }
}
