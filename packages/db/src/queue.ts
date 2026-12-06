// The job queue (ADR 3, P0-18): pg-boss in its own Postgres schema, behind a small interface so
// the rest of the code names jobs and payloads, not pg-boss, and the queue can move later.
//
// The API sends jobs; the worker runs them. Both build the queue with createJobQueue from the
// same database URL. The queue is a system path: it runs on the connection's own role, outside
// row-level security, so a job's handler must open withTenant itself for tenant data.
import { PgBoss } from 'pg-boss';
import type { TenantTx } from './tenant.js';

/**
 * Every job and its payload. Add a job here first; the API and the worker both read this list.
 * Payloads are plain JSON and carry ids, never secrets: they sit in the database until deleted.
 */
export interface JobPayloads {
  /** Proves that a job sent by the API runs in the worker (P0-18). */
  'system.ping': { sentAt: string };
}

export type JobName = keyof JobPayloads;

export const JOB_NAMES = ['system.ping'] as const satisfies readonly JobName[];

export interface SendOptions {
  /** Run no earlier than this time. */
  startAfter?: Date;
}

export type JobHandler<N extends JobName> = (
  data: JobPayloads[N],
  job: { id: string; name: N },
) => Promise<void>;

export interface JobQueue {
  /** Creates the queue's tables and queues if needed, and starts its upkeep. */
  start(): Promise<void>;
  /** Stops taking jobs and waits for running ones to finish. */
  stop(): Promise<void>;
  send<N extends JobName>(name: N, data: JobPayloads[N], options?: SendOptions): Promise<string>;
  /**
   * Sends a job inside a Prisma transaction, so it is queued only if the transaction commits: a
   * state change and its next job are written together (ADR 3).
   */
  sendInTransaction<N extends JobName>(
    tx: TenantTx,
    name: N,
    data: JobPayloads[N],
    options?: SendOptions,
  ): Promise<string>;
  /** Runs each job of this kind with the handler. A handler that throws is retried later. */
  work<N extends JobName>(name: N, handler: JobHandler<N>): Promise<void>;
}

export interface JobQueueOptions {
  /**
   * `worker` (the default) also runs the queue's upkeep: retries, expiry, deleting old jobs.
   * `sender` only sends, as the API does, so upkeep runs in one place.
   */
  role?: 'worker' | 'sender';
  /** Workers poll for new jobs this often, in seconds. pg-boss's minimum is 0.5. */
  pollingIntervalSeconds?: number;
}

/** Retries with growing delays, and keeps finished jobs for a week before deleting them. */
const QUEUE_DEFAULTS = {
  retryLimit: 5,
  retryDelay: 30,
  retryBackoff: true,
  deleteAfterSeconds: 7 * 24 * 60 * 60,
};

export function createJobQueue(connectionString: string, options: JobQueueOptions = {}): JobQueue {
  const sender = options.role === 'sender';
  const boss = new PgBoss({
    connectionString,
    schema: 'pgboss',
    application_name: sender ? 'amplify-api' : 'amplify-worker',
    supervise: !sender,
    schedule: !sender,
  });
  const polling = options.pollingIntervalSeconds ?? 2;

  const jobOptions = (sendOptions: SendOptions = {}) =>
    sendOptions.startAfter ? { startAfter: sendOptions.startAfter } : {};

  const sent = (id: string | null, name: string) => {
    // pg-boss answers null only for jobs it declines by a queue policy; none is set here.
    if (id === null) throw new Error(`Job ${name} was not queued`);
    return id;
  };

  return {
    async start() {
      await boss.start();
      for (const name of JOB_NAMES) {
        if (!(await boss.getQueue(name))) await boss.createQueue(name, QUEUE_DEFAULTS);
      }
    },
    async stop() {
      await boss.stop({ graceful: true, timeout: 20_000 });
    },
    async send(name, data, sendOptions) {
      return sent(await boss.send(name, data, jobOptions(sendOptions)), name);
    },
    async sendInTransaction(tx, name, data, sendOptions) {
      const db = {
        executeSql: async (text: string, values: unknown[] = []) => ({
          rows: await tx.$queryRawUnsafe<unknown[]>(text, ...values),
        }),
      };
      return sent(await boss.send(name, data, { ...jobOptions(sendOptions), db }), name);
    },
    async work(name, handler) {
      await boss.work<JobPayloads[typeof name]>(
        name,
        { pollingIntervalSeconds: polling },
        async (jobs) => {
          for (const job of jobs) await handler(job.data, { id: job.id, name });
        },
      );
    },
  };
}
