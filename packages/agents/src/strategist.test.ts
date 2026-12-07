import type { StrategyPlan } from '@amplify/shared';
import { EMPTY_BRAND_KIT } from '@amplify/shared';
import { describe, expect, it } from 'vitest';
import type { BrandContext } from './brand-context.js';
import { ClaudeClient } from './client.js';
import { checkPlan } from './guardrails/plan.js';
import { StrategyPlanSchema, demoPlan, strategistCall } from './strategist.js';

const context: BrandContext = {
  brand: { name: 'Example café', locale: 'ar', website: null },
  kit: EMPTY_BRAND_KIT,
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
      name: 'Visitors',
      language: 'ar',
      dialect: 'ar-EG',
      register: 'neutral',
      platforms: ['instagram', 'facebook'],
      toneNotes: 'Warm and welcoming',
      examplePosts: [],
    },
  ],
  facts: [{ claim: 'Monthly followers', value: '1200', unit: null }],
};

describe('demo plan', () => {
  it('fits the schema and passes the guardrails', () => {
    const plan = demoPlan(context, '2026-12');
    expect(StrategyPlanSchema.safeParse(plan).success).toBe(true);
    expect(checkPlan(plan, context, '2026-12')).toEqual([]);
  });

  it('follows the audiences and their platforms, with sourced dates in the month', () => {
    const plan = demoPlan(context, '2026-12');
    expect(plan.pillars.map((pillar) => pillar.audiences)).toEqual([
      ['Students'],
      ['Visitors'],
      ['Students', 'Visitors'],
    ]);
    expect(plan.channels.map((channel) => channel.platform)).toEqual([
      'instagram',
      'tiktok',
      'facebook',
    ]);
    expect(plan.keyDates.map((day) => day.date)).toEqual(['2026-12-25', '2026-12-31']);
    expect(plan.goals.every((goal) => goal.target === null)).toBe(true);
    expect(plan.dataRequests.length).toBeGreaterThan(0);
  });

  it('writes in English for an English brand', () => {
    const plan = demoPlan({ ...context, brand: { ...context.brand, locale: 'en' } }, '2026-10');
    expect(plan.keyDates[0]?.name).toBe('International Coffee Day');
  });
});

describe('checkPlan', () => {
  const base: StrategyPlan = demoPlan(context, '2026-12');

  it('flags dates without a source or outside the month', () => {
    const plan: StrategyPlan = {
      ...base,
      keyDates: [
        { date: '2026-12-10', name: 'A', angle: 'x', source: null },
        { date: '2027-01-01', name: 'B', angle: 'x', source: 'https://example.org/b' },
        { date: '2026-12-11', name: 'C', angle: 'x', source: 'not a url' },
      ],
    };
    expect(checkPlan(plan, context, '2026-12').map((f) => [f.rule, f.path])).toEqual([
      ['unsourced_date', 'keyDates.0'],
      ['date_outside_month', 'keyDates.1'],
      ['unsourced_date', 'keyDates.2'],
    ]);
  });

  it('flags numbers that no checked fact holds, in Arabic digits too', () => {
    const plan: StrategyPlan = {
      ...base,
      goals: [
        { goal: 'Grow in 2026', kpi: 'Followers', target: '1200' },
        { goal: 'Reach', kpi: 'Reach', target: '5000' },
        { goal: 'وصول', kpi: 'الوصول', target: '٣٠٠' },
      ],
    };
    expect(checkPlan(plan, context, '2026-12')).toEqual([
      { rule: 'unbacked_number', path: 'goals.1.target', detail: '5000' },
      { rule: 'unbacked_number', path: 'goals.2.target', detail: '٣٠٠' },
    ]);
  });

  it('flags a pillar for an audience the brand does not have', () => {
    const plan: StrategyPlan = {
      ...base,
      pillars: [{ name: 'P', description: 'd', audiences: ['Tourists'] }],
    };
    expect(checkPlan(plan, context, '2026-12')).toEqual([
      { rule: 'unknown_audience', path: 'pillars.0', detail: 'Tourists' },
    ]);
  });
});

describe('strategist call', () => {
  it('asks for the month with the brand context first and the plan schema', () => {
    const request = ClaudeClient.request(strategistCall(context, '2026-12'));
    const [first] = request.system ?? [];
    expect(typeof first === 'object' && first.text.includes('Example café')).toBe(true);
    expect(request.messages).toEqual([{ role: 'user', content: 'Write the plan for 2026-12.' }]);
    expect(request.output_config?.format).toBeDefined();
  });
});
