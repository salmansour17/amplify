import type { INestApplication } from '@nestjs/common';
import { Controller, Get, Logger, NotFoundException } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { DomainError } from '@amplify/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ErrorFilter } from '../src/http/error.filter.js';
import { Public, TenancyModule } from '../src/tenancy/index.js';
import { startApp } from './isolation/setup.js';

// Errors carry the request id (P0-21): the answer, its header, the log line and the Sentry
// report all share one id.
const reported = vi.hoisted(() => [] as { error: unknown; requestId: string | undefined }[]);
vi.mock('@amplify/shared/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@amplify/shared/server')>();
  return {
    ...actual,
    reportError: (error: unknown) => {
      reported.push({ error, requestId: actual.currentContext().requestId });
    },
  };
});

@Public()
@Controller('boom')
class BoomController {
  @Get('bug')
  bug(): never {
    throw new Error('Something broke');
  }

  @Get('domain')
  domain(): never {
    throw new DomainError('not_found', 'brand_not_found', 'No such brand');
  }

  @Get('http')
  http(): never {
    throw new NotFoundException();
  }
}

describe('errors carry the request id', () => {
  let app: INestApplication;
  let base: string;
  const logged: unknown[][] = [];

  beforeAll(async () => {
    app = await startApp({
      imports: [TenancyModule],
      controllers: [BoomController],
      providers: [{ provide: APP_FILTER, useClass: ErrorFilter }],
    });
    vi.spyOn(Logger.prototype, 'error').mockImplementation((...args: unknown[]) => {
      logged.push(args);
    });
    base = await app.getUrl();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it('answers a bug with a plain 500, and logs and reports it under the same id', async () => {
    const response = await fetch(`${base}/api/boom/bug`);
    const id = response.headers.get('x-request-id');
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      statusCode: 500,
      message: 'Internal server error',
      requestId: id,
    });
    expect(reported).toEqual([{ error: expect.any(Error) as unknown, requestId: id }]);
    expect(logged.at(-1)?.[0]).toBe('Something broke');
  });

  it("keeps the caller's safe request id", async () => {
    const response = await fetch(`${base}/api/boom/bug`, {
      headers: { 'x-request-id': 'proxy-req-0001' },
    });
    expect(response.headers.get('x-request-id')).toBe('proxy-req-0001');
    expect(await response.json()).toMatchObject({ requestId: 'proxy-req-0001' });
  });

  it('keeps domain and HTTP errors as they were, with the id, and reports neither', async () => {
    reported.length = 0;
    const domain = await fetch(`${base}/api/boom/domain`);
    expect(domain.status).toBe(404);
    expect(await domain.json()).toEqual({
      statusCode: 404,
      code: 'brand_not_found',
      message: 'No such brand',
      requestId: domain.headers.get('x-request-id'),
    });
    const http = await fetch(`${base}/api/boom/http`);
    expect(http.status).toBe(404);
    expect(await http.json()).toMatchObject({
      statusCode: 404,
      requestId: expect.any(String) as unknown,
    });
    expect(reported).toEqual([]);
  });
});
