import { describe, expect, it } from 'vitest';
import { currentContext, requestIdFrom, runWithContext } from './context.js';
import { JsonLogger, jsonLogs } from './logger.js';
import { initSentry, scrub } from './sentry.js';

const capture = () => {
  const lines: Record<string, unknown>[] = [];
  const logger = new JsonLogger((line) => lines.push(JSON.parse(line) as Record<string, unknown>));
  return { lines, logger };
};

describe('run context', () => {
  it('follows awaited and unawaited work, and is empty outside', async () => {
    expect(currentContext()).toEqual({});
    await runWithContext({ requestId: 'req-12345678' }, async () => {
      await Promise.resolve();
      const later = new Promise((resolve) => {
        setTimeout(() => {
          resolve(currentContext());
        }, 1);
      });
      expect(await later).toEqual({ requestId: 'req-12345678' });
    });
    expect(currentContext()).toEqual({});
  });

  it('keeps a safe incoming request id and replaces anything else', () => {
    expect(requestIdFrom('abc-123_4567.89:x')).toBe('abc-123_4567.89:x');
    for (const bad of [
      undefined,
      '',
      'short',
      'has space 12345',
      'line\nbreak12345',
      'x'.repeat(129),
      ['a'],
    ]) {
      expect(requestIdFrom(bad)).toMatch(/^[0-9a-f-]{36}$/);
    }
  });
});

describe('JsonLogger', () => {
  it('writes one JSON line with the context and the current request', () => {
    const { lines, logger } = capture();
    runWithContext({ requestId: 'req-12345678' }, () => {
      logger.log('Hello', 'Jobs');
    });
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'log',
        context: 'Jobs',
        msg: 'Hello',
        requestId: 'req-12345678',
      }),
    ]);
    expect(Date.parse(String(lines[0]?.time))).not.toBeNaN();
  });

  it("keeps the stack from Nest's error(message, stack, context)", () => {
    const { lines, logger } = capture();
    logger.error('Broke', 'Error: Broke\n    at here', 'Http');
    expect(lines[0]).toMatchObject({
      level: 'error',
      msg: 'Broke',
      stack: 'Error: Broke\n    at here',
      context: 'Http',
    });
  });

  it('keeps the stack of an Error and the job it ran in', () => {
    const { lines, logger } = capture();
    runWithContext({ jobId: 'j1', jobName: 'system.ping' }, () => {
      logger.error(new Error('Boom'), 'Jobs');
    });
    expect(lines[0]).toMatchObject({
      msg: 'Boom',
      context: 'Jobs',
      jobId: 'j1',
      jobName: 'system.ping',
    });
    expect(lines[0]?.stack).toContain('Error: Boom');
  });

  it('never breaks a line on odd messages', () => {
    const { lines, logger } = capture();
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    logger.warn({ a: 1 });
    logger.warn(circular);
    logger.warn('two\nlines');
    expect(lines.map((line) => line.msg)).toEqual(['{"a":1}', '[object Object]', 'two\nlines']);
  });
});

describe('jsonLogs', () => {
  it('is on in production and wherever LOG_FORMAT=json, and can be turned off', () => {
    expect(jsonLogs({})).toBe(false);
    expect(jsonLogs({ NODE_ENV: 'production' })).toBe(true);
    expect(jsonLogs({ NODE_ENV: 'production', LOG_FORMAT: 'pretty' })).toBe(false);
    expect(jsonLogs({ LOG_FORMAT: 'json' })).toBe(true);
  });
});

describe('Sentry', () => {
  it('stays off without a DSN', () => {
    const saved = process.env.SENTRY_DSN;
    delete process.env.SENTRY_DSN;
    expect(initSentry('test')).toBe(false);
    if (saved !== undefined) process.env.SENTRY_DSN = saved;
  });

  it('never sends sign-in headers, cookies or invitation tokens', () => {
    const event = scrub({
      request: {
        url: 'https://api.example/api/invitations/secret-token/accept',
        headers: { Authorization: 'Bearer abc', cookie: 'a=b', 'x-request-id': 'req-12345678' },
      },
      transaction: 'POST /api/invitations/secret-token/accept',
    });
    expect(event).toEqual({
      request: {
        url: 'https://api.example/api/invitations/[token]/accept',
        headers: {
          Authorization: '[removed]',
          cookie: '[removed]',
          'x-request-id': 'req-12345678',
        },
      },
      transaction: 'POST /api/invitations/[token]/accept',
    });
  });
});
