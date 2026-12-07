import { describe, expect, it } from 'vitest';
import { checkBrandRules, normalizeForMatching } from './brand-rules.js';

const kit = { bannedPhrases: ['cheap', 'best in town', 'إعلان مدفوع'], hashtagLimit: 3 };

describe('brand rules guardrail', () => {
  it('finds a banned phrase whatever the case, but not inside a longer word', () => {
    expect(checkBrandRules('The BEST  in town, honestly.', kit)).toEqual([
      { check: 'brand_rules', code: 'banned_phrase', detail: 'best in town' },
    ]);
    expect(checkBrandRules('Cheapest coffee? No: cheaper.', kit)).toEqual([]);
    expect(checkBrandRules('Not cheap.', kit).map((f) => f.detail)).toEqual(['cheap']);
  });

  it('matches Arabic written with or without diacritics and hamza forms', () => {
    expect(checkBrandRules('هذا اعلانٌ مدفوع للمقهى', kit)).toEqual([
      { check: 'brand_rules', code: 'banned_phrase', detail: 'إعلان مدفوع' },
    ]);
    expect(normalizeForMatching('مـدرسة أولى')).toBe(normalizeForMatching('مدرسه اولي'));
  });

  it('counts hashtags in any script against the limit', () => {
    expect(checkBrandRules('#قهوة #coffee #amman', kit)).toEqual([]);
    expect(checkBrandRules('#قهوة #coffee #amman #صباح', kit)).toEqual([
      { check: 'brand_rules', code: 'hashtag_limit', detail: '4 hashtags, limit 3' },
    ]);
    expect(checkBrandRules('#a #b #c #d #e', { ...kit, hashtagLimit: null })).toEqual([]);
  });

  it('ignores empty phrases', () => {
    expect(checkBrandRules('anything', { bannedPhrases: ['  '], hashtagLimit: null })).toEqual([]);
  });
});
