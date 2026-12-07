import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HealthController } from '../src/health/health.controller.js';
import { TenancyModule } from '../src/tenancy/index.js';
import { startApp } from './isolation/setup.js';

// In staging the web app calls the API from another domain (P0-19). Only the web app may.
describe('cross-origin calls', () => {
  let app: INestApplication;
  let base: string;
  const previous = process.env.APP_URL;

  beforeAll(async () => {
    process.env.APP_URL = 'https://web.example/';
    app = await startApp({ imports: [TenancyModule], controllers: [HealthController] });
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
    if (previous === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous;
  });

  const preflight = (origin: string) =>
    fetch(`${base}/api/health`, {
      method: 'OPTIONS',
      headers: {
        origin,
        'access-control-request-method': 'PATCH',
        'access-control-request-headers': 'authorization,content-type',
      },
    });

  it('lets the web app call the API with a bearer token', async () => {
    const response = await preflight('https://web.example');
    expect(response.headers.get('access-control-allow-origin')).toBe('https://web.example');
    expect(response.headers.get('access-control-allow-headers')).toBe('authorization,content-type');
    expect(response.headers.get('access-control-allow-credentials')).toBeNull();
  });

  it('gives any other site no permission', async () => {
    const response = await preflight('https://evil.example');
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });
});
