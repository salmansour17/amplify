import type { BrandKit } from '@amplify/shared';

// Guardrail "Brand rules" (ARCHITECTURE section 5): banned words and phrases and the hashtag
// limit from the brand kit. Deterministic, so it runs on every draft before anyone sees it.

export interface BrandRuleFinding {
  check: 'brand_rules';
  code: 'banned_phrase' | 'hashtag_limit';
  /** The banned phrase as the kit writes it, or the hashtag count and the limit. */
  detail: string;
}

/**
 * Text as the check compares it: compatible forms folded, lower case, Arabic diacritics and the
 * tatweel removed, and the letter variants that people write interchangeably made one, so
 * "إعلان" and "اعلان" match.
 */
export function normalizeForMatching(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when `phrase` appears in `text` as whole words, not inside a longer word. */
function contains(text: string, phrase: string): boolean {
  const needle = normalizeForMatching(phrase).trim();
  if (!needle) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${escape(needle)}(?![\\p{L}\\p{N}])`, 'u').test(text);
}

const HASHTAG = /#[\p{L}\p{N}_]+/gu;

export function checkBrandRules(
  text: string,
  kit: Pick<BrandKit, 'bannedPhrases' | 'hashtagLimit'>,
): BrandRuleFinding[] {
  const normalized = normalizeForMatching(text);
  const findings: BrandRuleFinding[] = kit.bannedPhrases
    .filter((phrase) => contains(normalized, phrase))
    .map((phrase) => ({ check: 'brand_rules', code: 'banned_phrase', detail: phrase }));
  const hashtags = text.match(HASHTAG)?.length ?? 0;
  if (kit.hashtagLimit !== null && hashtags > kit.hashtagLimit) {
    findings.push({
      check: 'brand_rules',
      code: 'hashtag_limit',
      detail: `${String(hashtags)} hashtags, limit ${String(kit.hashtagLimit)}`,
    });
  }
  return findings;
}
