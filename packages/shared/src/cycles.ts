import type { Platform } from './audiences.js';

// The weekly cycle (Phase 2, demo scope): ideas, the critic's review, drafts, two approval gates.
// The zod schemas that check the agents' answers live in packages/agents and match these types.

export const FORMATS = ['carousel', 'reel', 'static', 'text'] as const;
export type Format = (typeof FORMATS)[number];

export interface Idea {
  title: string;
  /** One audience per idea, by name as in the brand brain. */
  audience: string;
  /** The plan's pillar it serves, by name. */
  pillar: string;
  platform: Platform;
  format: Format;
  /** What the post says and why this audience cares. */
  angle: string;
}

export interface CriticReview {
  /** 1 to 5. */
  score: number;
  strengths: string;
  risks: string;
  recommended: boolean;
}

export interface Draft {
  platform: Platform;
  format: Format;
  /** The post text in the audience's language and dialect. */
  caption: string;
  hashtags: string[];
  /** For carousels: the text of each slide. Empty otherwise. */
  slides: string[];
  /** Facts the draft needs and the brand brain does not have: questions for the owner. */
  dataRequests: string[];
}

/** A guardrail finding on a draft. */
export interface DraftFinding {
  rule: 'banned_phrase' | 'hashtag_limit' | 'unbacked_number' | 'platform_limit';
  detail: string;
}

export const CYCLE_STATES = [
  'awaiting_idea_approval',
  'awaiting_draft_approval',
  'scheduled',
] as const;
export type CycleState = (typeof CYCLE_STATES)[number];

/** Where a cycle's output came from: Claude, or the prepared demo writers (ADR 18). */
export type CycleSource = 'claude' | 'demo';

/** Caption length limits per platform, for the platform guardrail. */
export const CAPTION_LIMITS: Record<Platform, number> = {
  instagram: 2200,
  facebook: 63206,
  tiktok: 2200,
  linkedin: 3000,
  x: 280,
  youtube: 5000,
  whatsapp: 1024,
  email: 10000,
};
