import type { Platform } from './audiences.js';

// The monthly plan (P1-09): what the strategist writes and the strategy screen shows. The zod
// schema that checks the model's answer lives in packages/agents and matches these types.

export interface PlanGoal {
  goal: string;
  /** How progress is measured, in words. */
  kpi: string;
  /**
   * A number to reach, only when the brand's checked facts give a baseline; otherwise null and
   * the plan asks for the figure in `dataRequests`. Agents never invent numbers.
   */
  target: string | null;
}

export interface PlanPillar {
  name: string;
  description: string;
  /** The audiences (by name, as in the brand brain) this pillar speaks to. */
  audiences: string[];
}

export interface PlanChannel {
  platform: Platform;
  /** What the channel is for this month. */
  role: string;
  postsPerWeek: number;
}

export interface PlanKeyDate {
  /** YYYY-MM-DD, inside the plan's month. */
  date: string;
  name: string;
  /** Why it matters for this brand. */
  angle: string;
  /** Where the date comes from: a URL. A date without one fails the guardrails. */
  source: string | null;
}

export interface StrategyPlan {
  summary: string;
  goals: PlanGoal[];
  pillars: PlanPillar[];
  channels: PlanChannel[];
  keyDates: PlanKeyDate[];
  /** Facts the plan needs and the brand brain does not have yet: questions for the owner. */
  dataRequests: string[];
}

/** A guardrail finding on a plan: where it is and which rule it breaks. */
export interface PlanFinding {
  rule: 'unsourced_date' | 'date_outside_month' | 'unbacked_number' | 'unknown_audience';
  /** Where in the plan, such as "keyDates.1" or "goals.0.target". */
  path: string;
  detail: string;
}

export const PLAN_STATUSES = ['draft', 'approved'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

/** Where a plan came from: Claude, or the prepared demo plan when no Claude key is set. */
export const PLAN_SOURCES = ['claude', 'demo'] as const;
export type PlanSource = (typeof PLAN_SOURCES)[number];

/** A month as the API takes it: YYYY-MM. */
export const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
