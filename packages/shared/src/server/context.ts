// What the server is doing right now (P0-21): the request or the job, so every log line and
// every error report can say which one it belongs to. Node only; the web app never imports it.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

export interface RunContext {
  /** Set for an HTTP request: the caller's X-Request-Id when it is safe, otherwise a new one. */
  requestId?: string;
  /** Set for a queued job. */
  jobId?: string;
  jobName?: string;
}

const storage = new AsyncLocalStorage<RunContext>();

/** Runs `fn` with this context; everything it starts, awaited or not, sees it. */
export function runWithContext<T>(context: RunContext, fn: () => T): T {
  return storage.run(context, fn);
}

export function currentContext(): RunContext {
  return storage.getStore() ?? {};
}

const SAFE_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/**
 * The id for a request: the incoming header when it looks like an id (so a proxy's id carries
 * through), never anything that could break a log line, otherwise a fresh UUID.
 */
export function requestIdFrom(header: unknown): string {
  return typeof header === 'string' && SAFE_ID.test(header) ? header : randomUUID();
}
