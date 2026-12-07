import { Logger } from '@nestjs/common';
import type { AgentCall, BrandContext } from '@amplify/agents';
import {
  ClaudeClient,
  criticCall,
  demoCritique,
  demoDrafts,
  demoIdeas,
  ideationCall,
  productionCall,
} from '@amplify/agents';
import type { CriticReview, CycleSource, Draft, Idea, StrategyPlan } from '@amplify/shared';
import { DomainError } from '@amplify/shared';

/** How many ideas a cycle starts with. */
export const IDEAS_PER_CYCLE = 6;

/** The weekly cycle's agents: Claude, or the prepared demo writers (ADR 18). */
export interface CycleAgents {
  source: CycleSource;
  ideas(context: BrandContext, plan: StrategyPlan): Promise<Idea[]>;
  critique(context: BrandContext, ideas: Idea[]): Promise<CriticReview[]>;
  drafts(context: BrandContext, ideas: Idea[]): Promise<Draft[]>;
}

export const CYCLE_AGENTS = Symbol('CYCLE_AGENTS');

export class ClaudeCycleAgents implements CycleAgents {
  readonly source = 'claude' as const;
  constructor(private readonly client = new ClaudeClient()) {}

  private async run<T>(call: AgentCall<T>): Promise<T> {
    const result = await this.client.run(call);
    if (!result.ok) {
      new Logger('CycleAgents').warn(`${call.step} failed: ${result.reason}`);
      throw new DomainError('conflict', 'agent_failed', `The ${call.step} agent ${result.reason}`);
    }
    return result.output;
  }

  async ideas(context: BrandContext, plan: StrategyPlan) {
    return (await this.run(ideationCall(context, plan, IDEAS_PER_CYCLE))).ideas;
  }

  async critique(context: BrandContext, ideas: Idea[]) {
    const { reviews } = await this.run(criticCall(context, ideas));
    if (reviews.length !== ideas.length) {
      throw new DomainError('conflict', 'agent_failed', 'The critic skipped an idea');
    }
    return reviews;
  }

  async drafts(context: BrandContext, ideas: Idea[]) {
    const { drafts } = await this.run(productionCall(context, ideas));
    if (drafts.length !== ideas.length) {
      throw new DomainError('conflict', 'agent_failed', 'Production skipped an idea');
    }
    return drafts;
  }
}

export class DemoCycleAgents implements CycleAgents {
  readonly source = 'demo' as const;
  ideas(context: BrandContext, plan: StrategyPlan) {
    return Promise.resolve(demoIdeas(context, plan, IDEAS_PER_CYCLE));
  }
  critique(context: BrandContext, ideas: Idea[]) {
    return Promise.resolve(demoCritique(context, ideas));
  }
  drafts(context: BrandContext, ideas: Idea[]) {
    return Promise.resolve(demoDrafts(context, ideas));
  }
}

/** Claude when a key is set; otherwise the demo writers. */
export function cycleAgentsFor(env: NodeJS.ProcessEnv = process.env): CycleAgents {
  return env.ANTHROPIC_API_KEY?.trim() ? new ClaudeCycleAgents() : new DemoCycleAgents();
}
