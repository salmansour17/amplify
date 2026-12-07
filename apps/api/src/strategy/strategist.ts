import { Logger } from '@nestjs/common';
import type { BrandContext, UsageRecord } from '@amplify/agents';
import { ClaudeClient, demoPlan, strategistCall } from '@amplify/agents';
import type { PlanSource, StrategyPlan } from '@amplify/shared';
import { DomainError } from '@amplify/shared';

/** Writes a monthly plan from the brand context: Claude, or the prepared demo plan (ADR 18). */
export interface Strategist {
  write(
    context: BrandContext,
    month: string,
  ): Promise<{ plan: StrategyPlan; source: PlanSource; usage: UsageRecord | null }>;
}

export const STRATEGIST = Symbol('STRATEGIST');

export class ClaudeStrategist implements Strategist {
  constructor(private readonly client = new ClaudeClient()) {}

  async write(context: BrandContext, month: string) {
    const result = await this.client.run(strategistCall(context, month));
    if (!result.ok) {
      new Logger('Strategist').warn(`Plan not written: ${result.reason}`);
      throw new DomainError('conflict', 'strategist_failed', `The strategist ${result.reason}`);
    }
    return { plan: result.output, source: 'claude' as const, usage: result.usage };
  }
}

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

/** Claude when a key is set; otherwise the demo plan, so the demo runs without a key. */
export function strategistFor(env: NodeJS.ProcessEnv = process.env): Strategist {
  if (env.ANTHROPIC_API_KEY?.trim()) return new ClaudeStrategist();
  new Logger('Strategist').warn('ANTHROPIC_API_KEY is not set: plans are the prepared demo plan.');
  return new DemoStrategist();
}
