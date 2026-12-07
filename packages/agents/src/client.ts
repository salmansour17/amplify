import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';
import type { AgentStep, Price } from './models.js';
import { BETAS, FALLBACKS, MAX_RETRIES, PRICES, STEP_CONFIG } from './models.js';

// The Claude client wrapper (P1-05, ARCHITECTURE section 4). Every agent calls Claude through
// `ClaudeClient.run`, which streams the request, lets the SDK retry, opts into server-side
// fallback on refusals, caches the stable prefix, checks structured output against its schema,
// and returns the output together with a usage record, whatever happened.

/** The parameters of a streamed beta request, as the SDK takes them. */
type StreamParams = Parameters<Anthropic['beta']['messages']['stream']>[0];

export interface AgentCall<T> {
  step: AgentStep;
  /** The prompt's version, such as "ideation@3", so every run can be traced to its prompt. */
  promptVersion: string;
  /** The brand context from `renderBrandContext`: first and cached, the same for every agent. */
  brandContext?: string;
  /** The agent's own instructions: second and cached, the same for every call of the step. */
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  /** A schema the answer must match; the answer is then parsed and checked against it. */
  output?: z.ZodType<T>;
  /** Server tools the step may use, from the model config (`models.ts`). */
  tools?: Anthropic.Beta.BetaToolUnion[];
}

export type RunStatus = 'ok' | 'refused' | 'truncated' | 'invalid_output' | 'error';

/** What one call used and cost. The `agent_run` record (ARCHITECTURE section 6) is made from it. */
export interface UsageRecord {
  step: AgentStep;
  promptVersion: string;
  /** The model the step asked for. */
  requestedModel: string;
  /** The model that answered: a fallback model when the requested one declined. */
  model: string;
  fallbackUsed: boolean;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** From list prices; null when a model's price is unknown. Not an invoice. */
  costUsd: number | null;
  latencyMs: number;
  status: RunStatus;
  stopReason: string | null;
  /** Why the model declined, when it did, for example "cyber". */
  refusalCategory: string | null;
  /** The API's request id, to find the call in the console. */
  requestId: string | null;
  error: string | null;
}

export type AgentResult<T> =
  | { ok: true; output: T; text: string; usage: UsageRecord }
  | { ok: false; reason: Exclude<RunStatus, 'ok'>; text: string; usage: UsageRecord };

interface TokenCounts {
  model: string;
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
}

const MILLION = 1_000_000;

function costOf(counts: TokenCounts[]): number | null {
  let total = 0;
  for (const part of counts) {
    const price: Price | undefined = PRICES[part.model];
    if (!price) return null;
    total +=
      (part.input * price.input +
        part.output * price.output +
        part.cacheRead * price.cacheRead +
        part.cacheWrite5m * price.cacheWrite5m +
        part.cacheWrite1h * price.cacheWrite1h) /
      MILLION;
  }
  return Math.round(total * 1_000_000) / 1_000_000;
}

/** Splits cache writes by lifetime; without a breakdown, all count as 5 minute writes. */
function writes(
  breakdown: Anthropic.Beta.BetaCacheCreation | null,
  total: number | null,
): { cacheWrite5m: number; cacheWrite1h: number } {
  if (!breakdown) return { cacheWrite5m: total ?? 0, cacheWrite1h: 0 };
  return {
    cacheWrite5m: breakdown.ephemeral_5m_input_tokens,
    cacheWrite1h: breakdown.ephemeral_1h_input_tokens,
  };
}

/** The tokens of each model that ran: one entry per attempt when a fallback took over. */
function tokenCounts(message: Anthropic.Beta.BetaMessage): TokenCounts[] {
  const { usage } = message;
  const attempts = (usage.iterations ?? []).filter(
    (entry) => entry.type === 'message' || entry.type === 'fallback_message',
  );
  if (attempts.length === 0) {
    return [
      {
        model: message.model,
        input: usage.input_tokens,
        output: usage.output_tokens,
        cacheRead: usage.cache_read_input_tokens ?? 0,
        ...writes(usage.cache_creation, usage.cache_creation_input_tokens),
      },
    ];
  }
  return attempts.map((entry) => ({
    model: ('model' in entry ? entry.model : null) ?? message.model,
    input: entry.input_tokens,
    output: entry.output_tokens,
    cacheRead: entry.cache_read_input_tokens,
    ...writes(entry.cache_creation, entry.cache_creation_input_tokens),
  }));
}

const textOf = (message: Anthropic.Beta.BetaMessage) =>
  message.content
    .filter((block): block is Anthropic.Beta.BetaTextBlock => block.type === 'text')
    .map((block) => block.text)
    .join('');

/** With tools, text before a tool call is a note; the answer is the last text block. */
const lastTextOf = (message: Anthropic.Beta.BetaMessage) =>
  message.content.filter((block) => block.type === 'text').at(-1)?.text ?? '';

function parseOutput<T>(
  schema: z.ZodType<T>,
  text: string,
): { ok: true; value: T } | { ok: false } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false };
  }
  const result = schema.safeParse(json);
  return result.success ? { ok: true, value: result.data } : { ok: false };
}

export interface ClaudeClientOptions {
  /** An Anthropic client; by default one that reads the key from the environment. */
  anthropic?: Anthropic;
  /** The clock, in milliseconds, for latency. */
  now?: () => number;
}

export class ClaudeClient {
  private readonly anthropic: Anthropic;
  private readonly now: () => number;

  constructor(options: ClaudeClientOptions = {}) {
    this.anthropic = options.anthropic ?? new Anthropic({ maxRetries: MAX_RETRIES });
    this.now = options.now ?? (() => performance.now());
  }

  /** The request exactly as sent, so tests and evals can check it. */
  static request<T>(call: AgentCall<T>): StreamParams {
    const config = STEP_CONFIG[call.step];
    const system: Anthropic.Beta.BetaTextBlockParam[] = [
      ...(call.brandContext
        ? [
            {
              type: 'text' as const,
              text: call.brandContext,
              cache_control: { type: 'ephemeral' as const },
            },
          ]
        : []),
      { type: 'text', text: call.system, cache_control: { type: 'ephemeral' } },
    ];
    return {
      model: config.model,
      max_tokens: config.maxTokens,
      betas: [...BETAS],
      fallbacks: FALLBACKS,
      thinking: { type: 'adaptive' },
      output_config: {
        effort: config.effort,
        ...(call.output ? { format: betaZodOutputFormat(call.output) } : {}),
      },
      system,
      messages: call.messages,
      ...(call.tools ? { tools: call.tools } : {}),
    };
  }

  async run<T = string>(call: AgentCall<T>): Promise<AgentResult<T>> {
    const requestedModel = STEP_CONFIG[call.step].model;
    const started = this.now();
    const base = {
      step: call.step,
      promptVersion: call.promptVersion,
      requestedModel,
    };

    let message: Anthropic.Beta.BetaMessage;
    let requestId: string | null = null;
    try {
      const stream = this.anthropic.beta.messages.stream(ClaudeClient.request(call));
      message = await stream.finalMessage();
      requestId = stream.request_id ?? null;
    } catch (error) {
      return {
        ok: false,
        reason: 'error',
        text: '',
        usage: {
          ...base,
          model: requestedModel,
          fallbackUsed: false,
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          costUsd: 0,
          latencyMs: Math.round(this.now() - started),
          status: 'error',
          stopReason: null,
          refusalCategory: null,
          requestId,
          error:
            error instanceof Anthropic.APIError
              ? `${String(error.status ?? 'no status')} ${error.name}`
              : error instanceof Error
                ? error.name
                : 'Unknown error',
        },
      };
    }

    const counts = tokenCounts(message);
    const text = call.tools ? lastTextOf(message) : textOf(message);
    const stopReason = message.stop_reason;
    let status: RunStatus = 'ok';
    let output: T | undefined;
    if (stopReason === 'refusal') status = 'refused';
    else if (stopReason === 'max_tokens') status = 'truncated';
    else if (call.output) {
      const parsed = parseOutput(call.output, text);
      if (parsed.ok) output = parsed.value;
      else status = 'invalid_output';
    } else {
      output = text as T;
    }

    const usage: UsageRecord = {
      ...base,
      model: message.model,
      fallbackUsed: (message.usage.iterations ?? []).some(
        (entry) => entry.type === 'fallback_message',
      ),
      inputTokens: counts.reduce((sum, part) => sum + part.input, 0),
      outputTokens: counts.reduce((sum, part) => sum + part.output, 0),
      cacheReadTokens: counts.reduce((sum, part) => sum + part.cacheRead, 0),
      cacheWriteTokens: counts.reduce(
        (sum, part) => sum + part.cacheWrite5m + part.cacheWrite1h,
        0,
      ),
      costUsd: costOf(counts),
      latencyMs: Math.round(this.now() - started),
      status,
      stopReason,
      refusalCategory: stopReason === 'refusal' ? (message.stop_details?.category ?? null) : null,
      requestId,
      error: null,
    };
    if (status === 'ok' && output !== undefined) return { ok: true, output, text, usage };
    return { ok: false, reason: status === 'ok' ? 'invalid_output' : status, text, usage };
  }
}
