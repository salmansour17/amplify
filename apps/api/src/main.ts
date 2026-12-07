import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { JobQueue } from '@amplify/db';
import { JsonLogger, jsonLogs } from '@amplify/shared/server';
import { AppModule, configureApp } from './app.module.js';
import { JOB_QUEUE } from './jobs/jobs.module.js';

async function bootstrap(): Promise<void> {
  // JSON lines in production (P0-21), set before Nest writes its first line.
  if (jsonLogs()) Logger.overrideLogger(new JsonLogger());
  const app = configureApp(await NestFactory.create(AppModule));
  app.enableShutdownHooks();
  await app.listen(Number(process.env['PORT'] ?? 3000));

  // One ping per start, so the worker's log shows that jobs from the API reach it (P0-18).
  const logger = new Logger('Jobs');
  try {
    const id = await app
      .get<JobQueue>(JOB_QUEUE)
      .send('system.ping', { sentAt: new Date().toISOString() });
    logger.log(`Sent system.ping ${id}`);
  } catch (error) {
    logger.warn(`Did not send system.ping: ${error instanceof Error ? error.message : 'unknown'}`);
  }
}

await bootstrap();
