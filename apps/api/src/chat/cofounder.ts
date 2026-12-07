import { Logger } from '@nestjs/common';
import type {
  AnswerFinding,
  BrandContext,
  ChatAnswer,
  ChatMessage,
  CofounderKnowledge,
} from '@amplify/agents';
import { ClaudeClient, checkAnswer, cofounderCall, demoAnswer } from '@amplify/agents';
import { runLive } from '../agent-runs.js';

/** An answer, who wrote it, and what the guardrails found in it. */
export interface CofounderReply extends ChatAnswer {
  source: 'claude' | 'demo';
  findings: AnswerFinding[];
}

/** Answers the owner's questions (P4-02): Claude, or the prepared answer (ADR 18). */
export interface Cofounder {
  answer(
    context: BrandContext,
    knowledge: CofounderKnowledge,
    messages: ChatMessage[],
  ): Promise<CofounderReply>;
}

export const COFOUNDER = Symbol('COFOUNDER');

export class DemoCofounder implements Cofounder {
  answer(context: BrandContext, knowledge: CofounderKnowledge) {
    const reply = demoAnswer(context, knowledge);
    return Promise.resolve({
      ...reply,
      source: 'demo' as const,
      findings: checkAnswer(reply.answer, context, knowledge),
    });
  }
}

/** Claude answers; when the call fails or takes too long, the prepared answer stands in. */
export class ClaudeCofounder implements Cofounder {
  constructor(
    private readonly client = new ClaudeClient(),
    private readonly fallback: Cofounder = new DemoCofounder(),
  ) {}

  async answer(context: BrandContext, knowledge: CofounderKnowledge, messages: ChatMessage[]) {
    const live = await runLive(this.client, cofounderCall(context, knowledge, messages), 60_000);
    if (!live) {
      new Logger('Cofounder').warn('Using the prepared answer instead.');
      return this.fallback.answer(context, knowledge, messages);
    }
    return {
      ...live.output,
      source: 'claude' as const,
      findings: checkAnswer(live.output.answer, context, knowledge),
    };
  }
}

export function cofounderFor(env: NodeJS.ProcessEnv = process.env): Cofounder {
  return env.ANTHROPIC_API_KEY?.trim() ? new ClaudeCofounder() : new DemoCofounder();
}
