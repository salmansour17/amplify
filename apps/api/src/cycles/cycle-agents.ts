import { Logger } from '@nestjs/common';
import type { BrandContext } from '@amplify/agents';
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
import { runLive } from '../agent-runs.js';

/** How many ideas a cycle starts with. */
export const IDEAS_PER_CYCLE = 6;

/** Ideas with the critic's review of each, and who wrote them. */
export interface Proposal {
  ideas: Idea[];
  reviews: CriticReview[];
  source: CycleSource;
}

/** The weekly cycle's agents: Claude, or the prepared demo writers (ADR 18). */
export interface CycleAgents {
  propose(context: BrandContext, plan: StrategyPlan): Promise<Proposal>;
  drafts(context: BrandContext, ideas: Idea[]): Promise<Draft[]>;
}

export const CYCLE_AGENTS = Symbol('CYCLE_AGENTS');

export class DemoCycleAgents implements CycleAgents {
  propose(context: BrandContext, plan: StrategyPlan) {
    const ideas = demoIdeas(context, plan, IDEAS_PER_CYCLE);
    return Promise.resolve({
      ideas,
      reviews: demoCritique(context, ideas),
      source: 'demo' as const,
    });
  }
  drafts(context: BrandContext, ideas: Idea[]) {
    return Promise.resolve(demoDrafts(context, ideas));
  }
}

/**
 * Claude writes the ideas, the reviews and the drafts. When a call fails, is refused, gives output
 * that does not fit the schema, skips an idea or takes too long, the prepared output is used for
 * that step, so a live demo never stops on a failed call. A proposal falls back whole, so a cycle
 * marked as Claude's has Claude's ideas and reviews.
 */
export class ClaudeCycleAgents implements CycleAgents {
  private readonly logger = new Logger('CycleAgents');
  constructor(
    private readonly client = new ClaudeClient(),
    private readonly fallback: CycleAgents = new DemoCycleAgents(),
  ) {}

  async propose(context: BrandContext, plan: StrategyPlan) {
    const ideas = await runLive(this.client, ideationCall(context, plan, IDEAS_PER_CYCLE));
    if (ideas && ideas.output.ideas.length > 0) {
      const critic = await runLive(this.client, criticCall(context, ideas.output.ideas));
      if (critic?.output.reviews.length === ideas.output.ideas.length) {
        return {
          ideas: ideas.output.ideas,
          reviews: critic.output.reviews,
          source: 'claude' as const,
        };
      }
    }
    this.logger.warn('Using the prepared ideas instead.');
    return this.fallback.propose(context, plan);
  }

  async drafts(context: BrandContext, ideas: Idea[]) {
    const live = await runLive(this.client, productionCall(context, ideas));
    if (live?.output.drafts.length === ideas.length) return live.output.drafts;
    this.logger.warn('Using the prepared drafts instead.');
    return this.fallback.drafts(context, ideas);
  }
}

/** Claude when a key is set; otherwise the demo writers. */
export function cycleAgentsFor(env: NodeJS.ProcessEnv = process.env): CycleAgents {
  return env.ANTHROPIC_API_KEY?.trim() ? new ClaudeCycleAgents() : new DemoCycleAgents();
}
