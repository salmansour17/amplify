// The single model config (CLAUDE.md, ARCHITECTURE section 4): every Claude model id and API
// feature the agents use lives in this file and nowhere else. A repository test fails if a model
// id appears anywhere else. Changing a model, an effort level or a prompt needs an eval run.

/** The agent steps that call Claude. Each has its own settings below. */
export const AGENT_STEPS = [
  'onboarding',
  'research',
  'strategist',
  'ideation',
  'critic',
  'production',
  'briefing',
  'chat',
] as const;
export type AgentStep = (typeof AGENT_STEPS)[number];

export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface StepConfig {
  model: string;
  /** How hard the model thinks. Claude Opus 5.5 defaults to medium, so every step sets it. */
  effort: Effort;
  /** A ceiling, not a target. Requests stream, so a high ceiling does not time out. */
  maxTokens: number;
}

/** The default model for every step until the eval suite shows a cheaper one holds quality. */
export const DEFAULT_MODEL = 'claude-opus-5-5';

export const STEP_CONFIG: Record<AgentStep, StepConfig> = {
  onboarding: { model: DEFAULT_MODEL, effort: 'medium', maxTokens: 32000 },
  research: { model: DEFAULT_MODEL, effort: 'high', maxTokens: 64000 },
  strategist: { model: DEFAULT_MODEL, effort: 'high', maxTokens: 64000 },
  ideation: { model: DEFAULT_MODEL, effort: 'high', maxTokens: 32000 },
  critic: { model: DEFAULT_MODEL, effort: 'high', maxTokens: 32000 },
  production: { model: DEFAULT_MODEL, effort: 'high', maxTokens: 64000 },
  briefing: { model: DEFAULT_MODEL, effort: 'medium', maxTokens: 8000 },
  /** Low effort: a chat answer should come in seconds. */
  chat: { model: DEFAULT_MODEL, effort: 'low', maxTokens: 8000 },
};

/**
 * When a model declines a request for policy reasons, the API re-runs it on the model's
 * server-defined fallback inside the same call (server-side fallback, beta). "default" routes by
 * the refusal's category, so this file keeps no fallback list.
 */
export const FALLBACKS = 'default';
export const BETAS = ['server-side-fallback-2026-07-01'] as const;

/**
 * The web fetch server tool (dynamic filtering variant), for steps that read a page the owner gave.
 * It fetches only addresses already in the conversation. A few pages are enough to read a site.
 */
export const WEB_FETCH_TOOL = {
  type: 'web_fetch_20260209',
  name: 'web_fetch',
  max_uses: 5,
} as const;

/** Retries for rate limits, overload and connection errors, done by the SDK with backoff. */
export const MAX_RETRIES = 3;

/** List prices in US dollars per million tokens, for the cost on each usage record. */
export interface Price {
  input: number;
  output: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  cacheRead: number;
}

/**
 * The models a call can end up on: the default and the fallbacks the API may choose. A model not
 * listed here gets no cost (null) rather than a guessed one. Cache writes cost 1.25 times the
 * input price for 5 minutes and twice for 1 hour.
 */
export const PRICES: Record<string, Price> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2 },
  'claude-opus-5': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'claude-opus-4-8': { input: 5, output: 25, cacheWrite5m: 6.25, cacheWrite1h: 10, cacheRead: 0.5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.1 },
};
