import { EMPTY_BRAND_KIT } from '@amplify/shared';
import { describe, expect, it } from 'vitest';
import type { BrandContext } from './brand-context.js';
import { ClaudeClient } from './client.js';
import {
  CriticReviewSchema,
  DraftSchema,
  IdeaSchema,
  criticCall,
  demoCritique,
  demoDrafts,
  demoIdeas,
  ideationCall,
  productionCall,
} from './cycle.js';
import { checkDraft } from './guardrails/draft.js';
import { demoPlan } from './strategist.js';

const context: BrandContext = {
  brand: { name: 'Example café', locale: 'ar', website: null },
  kit: { ...EMPTY_BRAND_KIT, bannedPhrases: ['best in town'], hashtagLimit: 2 },
  audiences: [
    {
      name: 'Students',
      language: 'ar',
      dialect: 'ar-JO',
      register: 'casual',
      platforms: ['instagram', 'tiktok'],
      toneNotes: null,
      examplePosts: [],
    },
    {
      name: 'Clinic visitors',
      language: 'en',
      dialect: 'en-GB',
      register: 'neutral',
      platforms: ['facebook'],
      toneNotes: null,
      examplePosts: [],
    },
  ],
  facts: [{ claim: 'Espresso price', value: '1.5', unit: 'JOD' }],
};
const plan = demoPlan(context, '2026-12');

describe('demo cycle writers', () => {
  const ideas = demoIdeas(context, plan);
  const reviews = demoCritique(context, ideas);
  const drafts = demoDrafts(context, ideas);

  it('writes six valid ideas, one audience each, on the plan channels', () => {
    expect(ideas).toHaveLength(6);
    const channels = plan.channels.map((channel) => channel.platform);
    for (const idea of ideas) {
      expect(IdeaSchema.safeParse(idea).success).toBe(true);
      expect(['Students', 'Clinic visitors']).toContain(idea.audience);
      expect(channels).toContain(idea.platform);
      expect(plan.pillars.map((pillar) => pillar.name)).toContain(idea.pillar);
    }
  });

  it('writes each idea in its audience language', () => {
    const english = ideas.find((idea) => idea.audience === 'Clinic visitors');
    expect(english?.angle).toMatch(/[a-z]/);
    const arabic = ideas.find((idea) => idea.audience === 'Students');
    expect(arabic?.title).toMatch(/[؀-ۿ]/);
  });

  it('reviews every idea and recommends four', () => {
    expect(reviews).toHaveLength(ideas.length);
    expect(reviews.every((review) => CriticReviewSchema.safeParse(review).success)).toBe(true);
    expect(reviews.filter((review) => review.recommended)).toHaveLength(4);
  });

  it('writes drafts that pass the guardrails, with data requests where a fact is missing', () => {
    expect(drafts.every((draft) => DraftSchema.safeParse(draft).success)).toBe(true);
    expect(drafts.flatMap((draft) => checkDraft(draft, context))).toEqual([]);
    expect(drafts.some((draft) => draft.dataRequests.length > 0)).toBe(true);
    expect(drafts.every((draft) => draft.hashtags.length <= 2)).toBe(true);
  });
});

describe('checkDraft', () => {
  const draft = {
    platform: 'x' as const,
    format: 'text' as const,
    caption: 'Best in town! Espresso for 1.5 JOD, now 20% off.',
    hashtags: ['#a', '#b', '#c'],
    slides: [],
    dataRequests: [],
  };

  it('flags banned phrases, hashtags over the limit and unbacked numbers', () => {
    expect(checkDraft(draft, context)).toEqual([
      { rule: 'banned_phrase', detail: 'best in town' },
      { rule: 'hashtag_limit', detail: '3 hashtags, limit 2' },
      { rule: 'unbacked_number', detail: '20' },
    ]);
  });

  it('flags a caption over the platform limit', () => {
    const long = { ...draft, caption: 'a'.repeat(300), hashtags: [] };
    expect(checkDraft(long, context)).toEqual([{ rule: 'platform_limit', detail: '300 of 280' }]);
  });
});

describe('cycle calls', () => {
  it('sends the brand context first with a schema for each step', () => {
    const ideas = demoIdeas(context, plan);
    for (const request of [
      ClaudeClient.request(ideationCall(context, plan, 6)),
      ClaudeClient.request(criticCall(context, ideas)),
      ClaudeClient.request(productionCall(context, ideas)),
    ]) {
      const [first] = request.system ?? [];
      expect(typeof first === 'object' && first.text.includes('Example café')).toBe(true);
      expect(request.output_config?.format).toBeDefined();
    }
  });
});
