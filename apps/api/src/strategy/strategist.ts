import { Logger } from '@nestjs/common';
import type { BrandContext, UsageRecord } from '@amplify/agents';
import { ClaudeClient, demoPlan, strategistCall } from '@amplify/agents';
import type { PlanSource, StrategyPlan } from '@amplify/shared';
import { runLive } from '../agent-runs.js';

/** Writes a monthly plan from the brand context: Claude, or the prepared demo plan (ADR 18). */
export interface Strategist {
  write(
    context: BrandContext,
    month: string,
  ): Promise<{ plan: StrategyPlan; source: PlanSource; usage: UsageRecord | null }>;
}

export const STRATEGIST = Symbol('STRATEGIST');

/** The prepared demo plan, built from the brand brain by code. No call to Claude. */
export class DemoStrategist implements Strategist {
  write(context: BrandContext, month: string) {
    return Promise.resolve({
      plan: demoPlan(context, month),
      source: 'demo' as const,
      usage: null,
    });
  }
}

/**
 * Claude writes the plan. When the call fails, is refused, gives output that does not fit the
 * schema or takes too long, the prepared demo plan is used and shown as one, so a live demo never
 * stops on a failed call.
 */
export class ClaudeStrategist implements Strategist {
  constructor(
    private readonly client = new ClaudeClient(),
    private readonly fallback: Strategist = new DemoStrategist(),
  ) {}

  async write(context: BrandContext, month: string) {
    const live = await runLive(this.client, strategistCall(context, month));
    if (live) return { plan: live.output, source: 'claude' as const, usage: live.usage };
    new Logger('Strategist').warn('Using the prepared demo plan instead.');
    return this.fallback.write(context, month);
  }
}

/** Claude when a key is set; otherwise the demo plan, so the demo runs without a key. */
export function strategistFor(env: NodeJS.ProcessEnv = process.env): Strategist {
  if (env.ANTHROPIC_API_KEY?.trim()) return new ClaudeStrategist();
  new Logger('Strategist').warn('ANTHROPIC_API_KEY is not set: plans are the prepared demo plan.');
  return new DemoStrategist();
}
