// Error reports (P0-21, ADR 15). Sentry's Node SDK runs on OpenTelemetry, so its traces are
// OpenTelemetry traces. Off unless SENTRY_DSN is set.
import * as Sentry from '@sentry/node';
import { currentContext } from './context.js';

/** Headers that carry sign-in or session secrets; never sent to Sentry. */
const SECRET_HEADERS = ['authorization', 'cookie', 'set-cookie'];

/**
 * Starts Sentry when SENTRY_DSN is set. Traces are off unless SENTRY_TRACES_SAMPLE_RATE is set,
 * since the free plan counts them. No personal data: no IP addresses, no cookies, no tokens.
 */
export function initSentry(serverName: string): boolean {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return false;
  Sentry.init({
    dsn,
    serverName,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
    ...(process.env.GIT_SHA ? { release: process.env.GIT_SHA } : {}),
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),
    // Only what finds a bug: no user details, cookies or bodies (brand facts and drafts stay
    // here), no query values, no database query data, no model inputs or outputs.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: {
        request: { allow: ['content-type', 'user-agent', 'x-request-id'] },
        response: { allow: ['content-type', 'x-request-id'] },
      },
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      genAI: { inputs: false, outputs: false },
    },
    beforeSend: (event) => scrub(event),
  });
  return true;
}

/** Invitation links carry their secret in the path (P0-16). */
const SECRET_PATH = /\/invitations\/[^/?#]+/g;

/**
 * A second guard after dataCollection: removes secret headers and the invitation token from the
 * address before an error event leaves the server.
 */
export function scrub<
  E extends { request?: { headers?: Record<string, string>; url?: string }; transaction?: string },
>(event: E): E {
  const request = event.request;
  if (request?.headers) {
    for (const name of Object.keys(request.headers)) {
      if (SECRET_HEADERS.includes(name.toLowerCase())) request.headers[name] = '[removed]';
    }
  }
  if (request?.url) request.url = request.url.replace(SECRET_PATH, '/invitations/[token]');
  if (event.transaction) {
    event.transaction = event.transaction.replace(SECRET_PATH, '/invitations/[token]');
  }
  return event;
}

/**
 * Reports an unexpected error with the request or job it happened in, so the Sentry event, the
 * log line and the answer to the caller share one id. Does nothing when Sentry is off.
 */
export function reportError(error: unknown): void {
  const run = currentContext();
  Sentry.withScope((scope) => {
    if (run.requestId) scope.setTag('request_id', run.requestId);
    if (run.jobId) scope.setTag('job_id', run.jobId);
    if (run.jobName) scope.setTag('job_name', run.jobName);
    Sentry.captureException(error);
  });
}
