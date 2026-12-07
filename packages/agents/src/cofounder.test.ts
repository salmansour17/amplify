import { EMPTY_BRAND_KIT } from '@amplify/shared';
import { describe, expect, it } from 'vitest';
import type { BrandContext } from './brand-context.js';
import { ClaudeClient } from './client.js';
import type { CofounderKnowledge } from './cofounder.js';
import { ChatAnswerSchema, checkAnswer, cofounderCall, demoAnswer } from './cofounder.js';

const context: BrandContext = {
  brand: { name: 'Example café', locale: 'en', website: null },
  kit: { ...EMPTY_BRAND_KIT, bannedPhrases: ['best in town'] },
  audiences: [],
  facts: [{ claim: 'Opening hours', value: '8:00 to 22:00', unit: null }],
};

const knowledge: CofounderKnowledge = {
  today: '2026-12-07',
  plan: null,
  cycles: [
    {
      weekStart: '2026-12-13',
      state: 'scheduled',
      ideas: [{ title: 'Morning study', audience: 'Students', chosen: true }],
      posts: [
        {
          platform: 'instagram',
          status: 'approved',
          scheduledFor: '2026-12-14T15:00:00.000Z',
          caption: 'Open from 8:00',
        },
      ],
    },
  ],
  waiting: [],
};

describe('co-founder chat', () => {
  it('flags numbers the data does not hold and banned phrases', () => {
    expect(checkAnswer('We open at 8:00 and post on 2026-12-14.', context, knowledge)).toEqual([]);
    expect(checkAnswer('Reach grew 40% and we are the best in town.', context, knowledge)).toEqual([
      { rule: 'banned_phrase', detail: 'best in town' },
      { rule: 'unbacked_number', detail: '40' },
    ]);
  });

  it('gives a prepared answer from the data when no key is set', () => {
    const answer = demoAnswer(context, knowledge);
    expect(ChatAnswerSchema.safeParse(answer).success).toBe(true);
    expect(answer.answer).toContain('1 approved posts');
    expect(checkAnswer(answer.answer, context, knowledge)).toEqual([]);
  });

  it('sends the brand context first and the workspace data with the instructions', () => {
    const request = ClaudeClient.request(
      cofounderCall(context, knowledge, [{ role: 'user', content: 'What is next?' }]),
    );
    const [brand, instructions] = request.system ?? [];
    expect(typeof brand === 'object' && brand.text.includes('Example café')).toBe(true);
    expect(typeof instructions === 'object' && instructions.text.includes('Morning study')).toBe(
      true,
    );
    expect(request.output_config?.effort).toBe('low');
  });
});
