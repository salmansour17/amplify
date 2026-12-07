import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { AgentCall } from './client.js';
import { ClaudeClient } from './client.js';
import { DEFAULT_MODEL, STEP_CONFIG } from './models.js';

// No test here calls the real API: a stand-in Anthropic client returns prepared messages.

interface Prepared {
  text?: string;
  stopReason?: string;
  model?: string;
  usage?: Record<string, unknown>;
  stopDetails?: Record<string, unknown> | null;
  fail?: Error;
}

function standIn(prepared: Prepared) {
  const sent: Record<string, unknown>[] = [];
  const anthropic = {
    beta: {
      messages: {
        stream: (params: Record<string, unknown>) => {
          sent.push(params);
          return {
            request_id: 'req_1',
            finalMessage: () =>
              prepared.fail
                ? Promise.reject(prepared.fail)
                : Promise.resolve({
                    model: prepared.model ?? DEFAULT_MODEL,
                    stop_reason: prepared.stopReason ?? 'end_turn',
                    stop_details: prepared.stopDetails ?? null,
                    content: [
                      { type: 'thinking', thinking: '', signature: 's' },
                      { type: 'text', text: prepared.text ?? '' },
                    ],
                    usage: {
                      input_tokens: 1000,
                      output_tokens: 500,
                      cache_read_input_tokens: 2000,
                      cache_creation_input_tokens: 0,
                      cache_creation: null,
                      iterations: null,
                      ...prepared.usage,
                    },
                  }),
          };
        },
      },
    },
  } as unknown as Anthropic;
  let clock = 0;
  const client = new ClaudeClient({
    anthropic,
    now: () => {
      clock += 250;
      return clock;
    },
  });
  return { client, sent };
}

const Ideas = z.object({ ideas: z.array(z.object({ title: z.string() })) });
const call: AgentCall<z.infer<typeof Ideas>> = {
  step: 'ideation',
  promptVersion: 'ideation@1',
  brandContext: 'You are working for the brand "Example café".',
  system: 'Suggest post ideas.',
  messages: [{ role: 'user', content: 'Three ideas for this week.' }],
  output: Ideas,
};

describe('Claude client', () => {
  it('streams with the step settings, server-side fallback and the stable prefix cached', async () => {
    const { client, sent } = standIn({ text: '{"ideas":[{"title":"A"}]}' });
    await client.run(call);
    const params = sent[0] ?? {};
    expect(params).toMatchObject({
      model: STEP_CONFIG.ideation.model,
      max_tokens: STEP_CONFIG.ideation.maxTokens,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      thinking: { type: 'adaptive' },
      output_config: { effort: STEP_CONFIG.ideation.effort },
    });
    expect(params.system).toEqual([
      expect.objectContaining({ text: call.brandContext, cache_control: { type: 'ephemeral' } }),
      expect.objectContaining({ text: call.system, cache_control: { type: 'ephemeral' } }),
    ]);
    expect((params.output_config as { format?: { type: string } }).format?.type).toBe(
      'json_schema',
    );
  });

  it('returns the checked output with a usage record and its cost', async () => {
    const { client } = standIn({ text: '{"ideas":[{"title":"A"}]}' });
    const result = await client.run(call);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.output.ideas[0]?.title).toBe('A');
    expect(result.usage).toMatchObject({
      step: 'ideation',
      promptVersion: 'ideation@1',
      model: DEFAULT_MODEL,
      fallbackUsed: false,
      inputTokens: 1000,
      outputTokens: 500,
      cacheReadTokens: 2000,
      status: 'ok',
      requestId: 'req_1',
      latencyMs: 250,
    });
    // 1000 x 4 + 500 x 20 + 2000 x 0.2, per million tokens.
    expect(result.usage.costUsd).toBe(0.0144);
  });

  it('reports a refusal with its category, and never an output', async () => {
    const { client } = standIn({
      stopReason: 'refusal',
      stopDetails: { type: 'refusal', category: 'cyber', explanation: null },
    });
    const result = await client.run(call);
    expect(result).toMatchObject({
      ok: false,
      reason: 'refused',
      usage: { status: 'refused', refusalCategory: 'cyber' },
    });
  });

  it('counts each model that ran when a fallback answered', async () => {
    const { client } = standIn({
      text: '{"ideas":[]}',
      model: 'claude-opus-4-8',
      usage: {
        iterations: [
          {
            type: 'message',
            model: DEFAULT_MODEL,
            input_tokens: 1000,
            output_tokens: 10,
            cache_read_input_tokens: 0,
            cache_creation_input_tokens: 0,
            cache_creation: null,
          },
          {
            type: 'fallback_message',
            model: 'claude-opus-4-8',
            input_tokens: 1000,
            output_tokens: 100,
            cache_read_input_tokens: 0,
            cache_creation_input_tokens: 0,
            cache_creation: null,
          },
        ],
      },
    });
    const result = await client.run(call);
    expect(result.usage).toMatchObject({
      model: 'claude-opus-4-8',
      requestedModel: DEFAULT_MODEL,
      fallbackUsed: true,
      inputTokens: 2000,
      outputTokens: 110,
    });
    // (1000 x 4 + 10 x 20) + (1000 x 5 + 100 x 25), per million tokens.
    expect(result.usage.costUsd).toBe(0.0117);
  });

  it('refuses output that does not match the schema, or was cut off', async () => {
    const wrong = await standIn({ text: '{"ideas":"none"}' }).client.run(call);
    expect(wrong).toMatchObject({ ok: false, reason: 'invalid_output' });
    const cut = await standIn({ text: '{"ideas":[', stopReason: 'max_tokens' }).client.run(call);
    expect(cut).toMatchObject({ ok: false, reason: 'truncated' });
  });

  it('still returns a usage record when the API fails after its retries', async () => {
    const failure = new Anthropic.APIConnectionError({ message: 'offline' });
    const result = await standIn({ fail: failure }).client.run(call);
    expect(result).toMatchObject({
      ok: false,
      reason: 'error',
      usage: { status: 'error', inputTokens: 0, costUsd: 0, model: DEFAULT_MODEL },
    });
    expect(result.usage.error).toContain('APIConnectionError');
  });

  it('returns plain text when no schema is given', async () => {
    const { client } = standIn({ text: 'Hello' });
    const result = await client.run({ ...call, output: undefined });
    expect(result).toMatchObject({ ok: true, output: 'Hello' });
  });
});
