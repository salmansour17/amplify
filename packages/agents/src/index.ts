// Agent prompts, output schemas, guardrail checks, evals and the single model config (task P1-05).
// Since P1-04: the brand context every agent reads, and the brand rules guardrail.
export { renderBrandContext } from './brand-context.js';
export type { BrandContext, BrandContextAudience, BrandContextFact } from './brand-context.js';
export { checkBrandRules, normalizeForMatching } from './guardrails/brand-rules.js';
export type { BrandRuleFinding } from './guardrails/brand-rules.js';
// Since P1-05: the one model config and the Claude client every agent calls through.
export {
  AGENT_STEPS,
  BETAS,
  DEFAULT_MODEL,
  FALLBACKS,
  MAX_RETRIES,
  PRICES,
  STEP_CONFIG,
  WEB_FETCH_TOOL,
} from './models.js';
export type { AgentStep, Effort, Price, StepConfig } from './models.js';
export { ClaudeClient } from './client.js';
export type {
  AgentCall,
  AgentResult,
  ClaudeClientOptions,
  RunStatus,
  UsageRecord,
} from './client.js';
// Since P1-09: the strategist, its prepared demo plan (ADR 18) and the plan guardrails.
export {
  STRATEGIST_PROMPT_VERSION,
  StrategyPlanSchema,
  demoPlan,
  strategistCall,
} from './strategist.js';
export { checkPlan } from './guardrails/plan.js';
// The weekly cycle's agents (demo scope): ideation, critic and production, each with a Claude
// call and a prepared demo writer (ADR 18), and the draft guardrails.
export {
  CRITIC_PROMPT_VERSION,
  CriticReviewSchema,
  DraftSchema,
  IDEATION_PROMPT_VERSION,
  IdeaSchema,
  PRODUCTION_PROMPT_VERSION,
  criticCall,
  demoCritique,
  demoDrafts,
  demoIdeas,
  ideationCall,
  productionCall,
} from './cycle.js';
export { checkDraft } from './guardrails/draft.js';
// The co-founder chat (P4-02, demo scope).
export {
  CHAT_PAGES,
  COFOUNDER_PROMPT_VERSION,
  ChatAnswerSchema,
  ChatInput,
  checkAnswer,
  cofounderCall,
  demoAnswer,
  renderKnowledge,
} from './cofounder.js';
export type {
  AnswerFinding,
  ChatAnswer,
  ChatMessage,
  ChatPage,
  CofounderKnowledge,
} from './cofounder.js';
// Onboarding from a website (P1-06, demo scope).
export {
  ONBOARDING_PROMPT_VERSION,
  OnboardingDraftSchema,
  checkOnboarding,
  onboardingCall,
} from './onboarding.js';
export type { OnboardingDraft, OnboardingFinding } from './onboarding.js';
