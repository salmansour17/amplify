import { EMPTY_BRAND_KIT } from '@amplify/shared';
import { describe, expect, it } from 'vitest';
import type { BrandContext } from './brand-context.js';
import { renderBrandContext } from './brand-context.js';

const context: BrandContext = {
  brand: { name: 'Example café', locale: 'ar', website: 'https://cafe.example' },
  kit: {
    ...EMPTY_BRAND_KIT,
    voice: 'Warm and brief.',
    voiceDo: ['Speak like a neighbour'],
    voiceDont: ['Shout in capitals'],
    bannedPhrases: ['cheap'],
    rules: ['Never compare prices with other cafés'],
    hashtagLimit: 3,
    colors: ['#6B3F2A'],
    fonts: ['IBM Plex Sans Arabic'],
    imageStyle: 'Daylight, real cups, no stock photos.',
    competitors: [{ name: 'Other café', website: null, notes: 'Opens earlier' }],
  },
  audiences: [
    {
      name: 'Students',
      language: 'ar',
      dialect: 'ar-JO',
      register: 'casual',
      platforms: ['instagram'],
      toneNotes: 'Short sentences.',
      examplePosts: ['Coffee before class?'],
    },
  ],
  facts: [{ claim: 'Price of a flat white', value: '2.5', unit: 'JOD' }],
};

describe('brand context', () => {
  it('shows every agent the voice, guardrails, visual identity, audiences, facts and competitors', () => {
    const text = renderBrandContext(context);
    for (const piece of [
      'Warm and brief.',
      '- Speak like a neighbour',
      '- Shout in capitals',
      '- cheap',
      '- Never compare prices with other cafés',
      'Most hashtags per post: 3',
      '#6B3F2A',
      'IBM Plex Sans Arabic',
      'Daylight, real cups',
      'Students: ar, dialect ar-JO, casual register',
      'Example post: Coffee before class?',
      '- Price of a flat white: 2.5 JOD',
      '- Other café: Opens earlier',
      'Never invent numbers, names, quotes or testimonials.',
    ]) {
      expect(text, piece).toContain(piece);
    }
  });

  it('says plainly what is missing, and is the same text every time', () => {
    const empty = renderBrandContext({
      brand: { name: 'New', locale: 'en', website: null },
      kit: EMPTY_BRAND_KIT,
      audiences: [],
      facts: [],
    });
    expect(empty).toContain('How the brand sounds: (not described yet)');
    expect(empty).toContain('<facts>\n(none given)\n</facts>');
    expect(renderBrandContext(context)).toBe(renderBrandContext(context));
  });
});
