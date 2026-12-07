import { describe, expect, it } from 'vitest';
import type { OnboardingDraft } from './onboarding.js';
import { checkOnboarding, onboardingCall } from './onboarding.js';

const draft = (sourceUrl: string, dialect = 'ar-JO'): OnboardingDraft =>
  ({
    facts: [{ claim: 'Founded', value: '1999', unit: null, sourceUrl }],
    audiences: [
      {
        name: 'Students',
        language: 'ar',
        dialect,
        register: 'casual',
        platforms: [],
        toneNotes: '',
      },
    ],
    voice: '',
  }) as OnboardingDraft;

describe('onboarding from a website (P1-06)', () => {
  it('accepts facts from the site, its www form and its subdomains', () => {
    expect(checkOnboarding(draft('https://example.com/about'), 'https://www.example.com')).toEqual(
      [],
    );
    expect(checkOnboarding(draft('https://shop.example.com/x'), 'https://example.com')).toEqual([]);
  });

  it('flags a fact from another site and a dialect of another language', () => {
    expect(
      checkOnboarding(draft('https://notexample.com/x', 'en-GB'), 'https://example.com'),
    ).toEqual([
      { rule: 'source_off_site', path: 'facts.0', detail: 'https://notexample.com/x' },
      { rule: 'dialect_mismatch', path: 'audiences.0', detail: 'en-GB' },
    ]);
  });

  it('lets web fetch read only the business site', () => {
    expect(onboardingCall('https://www.example.com').tools).toEqual([
      expect.objectContaining({ name: 'web_fetch', allowed_domains: ['example.com'] }),
    ]);
  });
});
