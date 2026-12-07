import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JsonLogger, jsonLogs } from '@amplify/shared/server';
import { WorkerModule } from './worker.module.js';

async function bootstrap(): Promise<void> {
  // JSON lines in production (P0-21), set before Nest writes its first line.
  if (jsonLogs()) Logger.overrideLogger(new JsonLogger());
  const app = await NestFactory.createApplicationContext(WorkerModule);
  app.enableShutdownHooks();
  new Logger('Worker').log('Worker started');
}

await bootstrap();
