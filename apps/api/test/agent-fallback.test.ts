import type {
  AgentCall,
  AgentResult,
  BrandContext,
  ClaudeClient,
  UsageRecord,
} from '@amplify/agents';
import { demoCritique, demoDrafts, demoIdeas, demoPlan } from '@amplify/agents';
import { EMPTY_BRAND_KIT } from '@amplify/shared';
import { describe, expect, it } from 'vitest';
import { runLive } from '../src/agent-runs.js';
import { ClaudeCycleAgents } from '../src/cycles/cycle-agents.js';
import { ClaudeStrategist } from '../src/strategy/strategist.js';

// A live demo must not stop on a failed call (ADR 18): every failure falls back to the prepared
// output, and only output Claude wrote is marked as Claude's.

const context: BrandContext = {
  brand: { name: 'Example café', locale: 'en', website: null },
  kit: EMPTY_BRAND_KIT,
  audiences: [
    {
      name: 'Students',
      language: 'en',
      dialect: 'en-GB',
      register: 'casual',
      platforms: ['instagram'],
      toneNotes: null,
      examplePosts: [],
    },
  ],
  facts: [],
};
const plan = demoPlan(context, '2026-12');
const ideas = demoIdeas(context, plan, 6);

const usage = (status: UsageRecord['status']): UsageRecord => ({
  step: 'strategist',
  promptVersion: 'test@1',
  requestedModel: 'm',
  model: 'm',
  fallbackUsed: false,
  inputTokens: 1,
  outputTokens: 1,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  costUsd: 0,
  latencyMs: 1,
  status,
  stopReason: null,
  refusalCategory: null,
  requestId: null,
  error: null,
});

/** A client that answers each call in turn: an output, or 'fail' or 'hang'. */
function fakeClient(answers: unknown[]): ClaudeClient {
  let index = 0;
  return {
    run<T>(_call: AgentCall<T>): Promise<AgentResult<T>> {
      const answer = answers[index++];
      if (answer === 'hang') return new Promise(() => undefined);
      if (answer === 'fail') {
        return Promise.resolve({ ok: false, reason: 'refused', text: '', usage: usage('refused') });
      }
      return Promise.resolve({ ok: true, output: answer as T, text: '', usage: usage('ok') });
    },
  } as unknown as ClaudeClient;
}

describe('live agent calls with a fallback', () => {
  it('keeps a plan Claude wrote, with its usage', async () => {
    const written = await new ClaudeStrategist(fakeClient([plan])).write(context, '2026-12');
    expect(written.source).toBe('claude');
    expect(written.usage?.status).toBe('ok');
  });

  it('uses the prepared plan, marked as demo, when Claude declines', async () => {
    const written = await new ClaudeStrategist(fakeClient(['fail'])).write(context, '2026-12');
    expect(written).toEqual({ plan, source: 'demo', usage: null });
  });

  it('gives up on a call that passes its deadline', async () => {
    const call = { step: 'strategist', promptVersion: 'test@1' } as AgentCall<unknown>;
    expect(await runLive(fakeClient(['hang']), call, 10)).toBeNull();
  });

  it("marks a cycle as Claude's only when Claude wrote the ideas and every review", async () => {
    const reviews = demoCritique(context, ideas);
    const live = await new ClaudeCycleAgents(fakeClient([{ ideas }, { reviews }])).propose(
      context,
      plan,
    );
    expect(live.source).toBe('claude');

    const skipped = await new ClaudeCycleAgents(
      fakeClient([{ ideas }, { reviews: reviews.slice(1) }]),
    ).propose(context, plan);
    expect(skipped.source).toBe('demo');
  });

  it('uses the prepared drafts when production fails', async () => {
    const chosen = ideas.slice(0, 2);
    const drafts = await new ClaudeCycleAgents(fakeClient(['fail'])).drafts(context, chosen);
    expect(drafts).toEqual(demoDrafts(context, chosen));
  });
});
