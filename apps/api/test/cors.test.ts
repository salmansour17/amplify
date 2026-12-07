import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HealthController } from '../src/health/health.controller.js';
import { TenancyModule } from '../src/tenancy/index.js';
import { startApp } from './isolation/setup.js';

// In staging the web app calls the API from another domain (P0-19). Only the web app may.
describe('cross-origin calls', () => {
  let app: INestApplication;
  let base: string;
  const previous = { app: process.env.APP_URL, preview: process.env.APP_PREVIEW_HOST };

  beforeAll(async () => {
    process.env.APP_URL = 'https://web.example/';
    process.env.APP_PREVIEW_HOST = 'previews.example';
    app = await startApp({ imports: [TenancyModule], controllers: [HealthController] });
    base = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
    if (previous.app === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous.app;
    if (previous.preview === undefined) delete process.env.APP_PREVIEW_HOST;
    else process.env.APP_PREVIEW_HOST = previous.preview;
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
    expect(response.headers.get('access-control-allow-headers')).toBe(
      'authorization,content-type,x-request-id',
    );
    expect(response.headers.get('access-control-allow-credentials')).toBeNull();
  });

  it('gives any other site no permission', async () => {
    const response = await preflight('https://evil.example');
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('lets a pull request preview call the API (P0-20)', async () => {
    const response = await preflight('https://pr-42.previews.example');
    expect(response.headers.get('access-control-allow-origin')).toBe(
      'https://pr-42.previews.example',
    );
  });

  it('refuses look-alikes of the preview host', async () => {
    for (const origin of [
      'http://pr-42.previews.example',
      'https://previews.example.evil.example',
      'https://evilpreviews.example',
      'https://a.b.previews.example',
    ]) {
      const response = await preflight(origin);
      expect(response.headers.get('access-control-allow-origin'), origin).toBeNull();
    }
  });
});
