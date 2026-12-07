// Agent prompts, output schemas, guardrail checks, evals and the single model config (task P1-05).
// Since P1-04: the brand context every agent reads, and the brand rules guardrail.
export { renderBrandContext } from './brand-context.js';
export type { BrandContext, BrandContextAudience, BrandContextFact } from './brand-context.js';
export { checkBrandRules, normalizeForMatching } from './guardrails/brand-rules.js';
export type { BrandRuleFinding } from './guardrails/brand-rules.js';
