import type { Draft, DraftFinding } from '@amplify/shared';
import { CAPTION_LIMITS } from '@amplify/shared';
import type { BrandContext } from '../brand-context.js';
import { checkBrandRules } from './brand-rules.js';

// Guardrails for a draft (ARCHITECTURE section 5, demo scope): the brand's banned phrases and
// hashtag limit, numbers no checked fact supports, and the platform's caption length.

const NUMBER = /\p{N}+(?:[.,]\p{N}+)*/gu;

export function checkDraft(draft: Draft, context: BrandContext): DraftFinding[] {
  const text = [draft.caption, ...draft.slides, draft.hashtags.join(' ')].join('\n');
  const findings: DraftFinding[] = checkBrandRules(text, context.kit).map((finding) => ({
    rule: finding.code,
    detail: finding.detail,
  }));
  const allowed = new Set(
    context.facts.flatMap((fact) => [...fact.value.matchAll(NUMBER)].map((match) => match[0])),
  );
  const prose = [draft.caption, ...draft.slides].join('\n');
  for (const number of new Set([...prose.matchAll(NUMBER)].map((match) => match[0]))) {
    if (!allowed.has(number)) findings.push({ rule: 'unbacked_number', detail: number });
  }
  const limit = CAPTION_LIMITS[draft.platform];
  if (draft.caption.length > limit) {
    findings.push({
      rule: 'platform_limit',
      detail: `${String(draft.caption.length)} of ${String(limit)}`,
    });
  }
  return findings;
}
