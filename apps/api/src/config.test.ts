import { afterEach, describe, expect, it } from 'vitest';
import { corsOrigins, previewOrigin, version } from './config.js';

describe('config', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('allows only the web app when no preview host is set', () => {
    delete process.env.APP_PREVIEW_HOST;
    process.env.APP_URL = 'https://web.example/';
    expect(corsOrigins()).toEqual(['https://web.example']);
  });

  it('matches one subdomain of the preview host over https', () => {
    process.env.APP_PREVIEW_HOST = 'amplify-staging.pages.dev';
    const preview = previewOrigin();
    expect(preview?.test('https://pr-7.amplify-staging.pages.dev')).toBe(true);
    expect(preview?.test('https://amplify-staging.pages.dev')).toBe(false);
    expect(preview?.test('https://pr-7.amplify-stagingXpages.dev')).toBe(false);
  });

  it('refuses a preview host that is not a host name', () => {
    process.env.APP_PREVIEW_HOST = '.*';
    expect(() => previewOrigin()).toThrow(/APP_PREVIEW_HOST/);
  });

  it('reports the deployed commit, or dev', () => {
    delete process.env.GIT_SHA;
    expect(version()).toBe('dev');
    process.env.GIT_SHA = 'abc123';
    expect(version()).toBe('abc123');
  });
});
