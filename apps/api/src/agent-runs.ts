import { Logger } from '@nestjs/common';
import type { AgentCall, AgentResult, ClaudeClient, UsageRecord } from '@amplify/agents';

// How the API runs a live agent call during the demo (ADR 18): with a deadline, a log line per
// call with its cost, and a plain failure the caller can fall back from. Agent run records in the
// database (ARCHITECTURE section 6) replace the log line later (P2-08).

/** The longest a live call may take before the prepared output is used instead. */
export const AGENT_DEADLINE_MS = Number(process.env.AGENT_DEADLINE_MS ?? 150_000);

const logger = new Logger('AgentRuns');

export function logUsage(usage: UsageRecord): void {
  const cost = usage.costUsd === null ? 'unknown cost' : `$${usage.costUsd.toFixed(4)}`;
  logger.log(
    `${usage.promptVersion} ${usage.status} on ${usage.model}: ${String(usage.inputTokens)} in, ` +
      `${String(usage.outputTokens)} out, ${cost}, ${String(usage.latencyMs)} ms` +
      (usage.error ? ` (${usage.error})` : ''),
  );
}

/**
 * Runs one call. Resolves to the output and its usage, or to null when the call failed, was refused, gave
 * output that does not fit the schema, or missed the deadline. A call past its deadline is not
 * cancelled; its usage is still logged when it ends.
 */
export async function runLive<T>(
  client: ClaudeClient,
  call: AgentCall<T>,
  deadlineMs = AGENT_DEADLINE_MS,
): Promise<{ output: T; usage: UsageRecord } | null> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<'late'>((resolve) => {
    timer = setTimeout(() => {
      resolve('late');
    }, deadlineMs);
  });
  const running = client.run(call).then((result: AgentResult<T>) => {
    logUsage(result.usage);
    return result;
  });
  try {
    const result = await Promise.race([running, late]);
    if (result === 'late') {
      logger.warn(`${call.promptVersion} passed its ${String(deadlineMs)} ms deadline`);
      return null;
    }
    return result.ok ? { output: result.output, usage: result.usage } : null;
  } finally {
    clearTimeout(timer);
  }
}
