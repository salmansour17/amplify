import { z } from 'zod';
import type { BrandContext } from './brand-context.js';
import { renderBrandContext } from './brand-context.js';
import type { AgentCall } from './client.js';
import { checkBrandRules } from './guardrails/brand-rules.js';

// The co-founder chat (P4-02, demo scope): answers the owner's questions from the brand brain and
// the workspace's own data, and points to the page that holds more. `cofounderCall` is the Claude
// call; `demoAnswer` is the prepared answer when no key is set (ADR 18). Every answer goes through
// `checkAnswer` before anyone sees it.

export const COFOUNDER_PROMPT_VERSION = 'cofounder@2';

/** The pages an answer can point to. */
export const CHAT_PAGES = [
  'today',
  'strategy',
  'cycles',
  'calendar',
  'approvals',
  'brand',
] as const;
export type ChatPage = (typeof CHAT_PAGES)[number];

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** What the workspace holds for the brand, as the API gathers it. Nothing here is from a model. */
export interface CofounderKnowledge {
  /** YYYY-MM-DD. */
  today: string;
  plan: {
    month: string;
    status: 'draft' | 'approved';
    summary: string;
    goals: { goal: string; kpi: string; target: string | null }[];
    pillars: string[];
    channels: { platform: string; postsPerWeek: number }[];
    keyDates: { date: string; name: string }[];
    dataRequests: string[];
  } | null;
  cycles: {
    weekStart: string;
    state: string;
    ideas: { title: string; audience: string; chosen: boolean }[];
    posts: { platform: string; status: string; scheduledFor: string | null; caption: string }[];
  }[];
  waiting: string[];
}

/** What the web app sends: the last messages of the conversation, ending with the question. */
export const ChatInput = z.strictObject({
  messages: z
    .array(
      z.strictObject({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(2000),
      }),
    )
    .min(1)
    .max(12)
    .refine((messages) => messages.at(-1)?.role === 'user', 'The last message is the question'),
});

export const ChatAnswerSchema = z.object({
  answer: z.string().trim().min(1).max(2000),
  links: z.array(z.enum(CHAT_PAGES)).max(3),
});
export type ChatAnswer = z.infer<typeof ChatAnswerSchema>;

export interface AnswerFinding {
  rule: string;
  detail: string;
}

const INSTRUCTIONS = `You are Amplify, the marketing co-founder of the business described above. Answer the owner's latest question using only the brand brain above and the workspace data in the next block.

Rules you must follow:
- If the data does not hold the answer, say so plainly and say which page of Amplify would hold it or where to add it. Do not guess.
- Write every number exactly as the data gives it, in the same digits: a time given as 22:00 stays 22:00, never 10 at night or ٢٢.
- Never invent numbers, names, quotes, results or testimonials. There are no analytics yet, so you know nothing about reach, engagement or sales; say so if asked.
- Answer in the language of the question. In Arabic, write warm, natural Arabic.
- Keep it short: at most 120 words, in plain sentences, with no headings or lists unless the owner asks for a list.
- When a page of Amplify would help, name it in links: today, strategy (the monthly plan), cycles (weekly ideas and drafts), calendar, approvals, brand (the brand brain).`;

const line = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Posts approved or posted, counted from the data. */
const approvedPosts = (knowledge: CofounderKnowledge) =>
  knowledge.cycles.flatMap((cycle) => cycle.posts.filter((post) => post.status !== 'draft')).length;

/** The workspace data as plain text for the prompt. */
export function renderKnowledge(knowledge: CofounderKnowledge): string {
  const parts = [`Today is ${knowledge.today}.`];
  const plan = knowledge.plan;
  if (plan) {
    parts.push(
      `Plan for ${plan.month} (${plan.status}): ${line(plan.summary)}`,
      ...plan.goals.map(
        (goal) =>
          `Goal: ${line(goal.goal)}; KPI: ${line(goal.kpi)}; target: ${goal.target ?? 'not set'}`,
      ),
      `Pillars: ${plan.pillars.join('; ')}`,
      `Channels: ${plan.channels.map((c) => `${c.platform} ${String(c.postsPerWeek)} a week`).join('; ')}`,
      `Key dates: ${plan.keyDates.map((d) => `${d.date} ${d.name}`).join('; ') || 'none'}`,
      `Open data requests: ${plan.dataRequests.join('; ') || 'none'}`,
    );
  } else {
    parts.push('No plan is written for next month yet.');
  }
  for (const cycle of knowledge.cycles) {
    parts.push(`Cycle for the week of ${cycle.weekStart}: ${cycle.state}.`);
    for (const idea of cycle.ideas) {
      parts.push(
        `Idea${idea.chosen ? ' (chosen)' : ''}: ${line(idea.title)}, for ${idea.audience}`,
      );
    }
    for (const post of cycle.posts) {
      parts.push(
        `Post on ${post.platform}, ${post.status}${post.scheduledFor ? `, for ${post.scheduledFor}` : ''}: ${line(post.caption).slice(0, 160)}`,
      );
    }
  }
  if (knowledge.cycles.length === 0) parts.push('No weekly cycle has started yet.');
  parts.push(`Approved posts on the calendar: ${String(approvedPosts(knowledge))}.`);
  parts.push(
    knowledge.waiting.length > 0
      ? `Waiting for the owner: ${knowledge.waiting.join('; ')}`
      : 'Nothing waits for the owner.',
  );
  return parts.join('\n');
}

export function cofounderCall(
  context: BrandContext,
  knowledge: CofounderKnowledge,
  messages: ChatMessage[],
): AgentCall<ChatAnswer> {
  return {
    step: 'chat',
    promptVersion: COFOUNDER_PROMPT_VERSION,
    brandContext: renderBrandContext(context),
    system: `${INSTRUCTIONS}\n\nWorkspace data:\n${renderKnowledge(knowledge)}`,
    messages,
    output: ChatAnswerSchema,
  };
}

const NUMBER = /\p{N}+(?:[.,]\p{N}+)*/gu;
const numbers = (text: string) => new Set([...text.matchAll(NUMBER)].map((match) => match[0]));

/**
 * Guardrails for an answer: the brand's banned phrases, and numbers that are not in the facts or
 * the workspace data the answer was given.
 */
export function checkAnswer(
  answer: string,
  context: BrandContext,
  knowledge: CofounderKnowledge,
): AnswerFinding[] {
  const findings: AnswerFinding[] = checkBrandRules(answer, context.kit).map((finding) => ({
    rule: finding.code,
    detail: finding.detail,
  }));
  const allowed = numbers(
    [renderKnowledge(knowledge), ...context.facts.map((fact) => fact.value)].join('\n'),
  );
  for (const number of numbers(answer)) {
    if (!allowed.has(number)) findings.push({ rule: 'unbacked_number', detail: number });
  }
  return findings;
}

/** The prepared answer when no key is set: where things stand, counted from the data. */
export function demoAnswer(context: BrandContext, knowledge: CofounderKnowledge): ChatAnswer {
  const arabic = context.brand.locale === 'ar';
  const plan = knowledge.plan;
  const scheduled = approvedPosts(knowledge);
  const planText = arabic
    ? plan
      ? `خطة ${plan.month} ${plan.status === 'approved' ? 'معتمدة' : 'بانتظار موافقتك'}.`
      : 'خطة الشهر القادم لم تُكتب بعد.'
    : plan
      ? `The plan for ${plan.month} is ${plan.status === 'approved' ? 'approved' : 'waiting for your approval'}.`
      : "Next month's plan is not written yet.";
  const postsText = arabic
    ? `في التقويم ${String(scheduled)} منشورات موافق عليها.`
    : `${String(scheduled)} approved posts are on the calendar.`;
  const note = arabic
    ? 'هذا رد تجريبي جاهز؛ الإجابات الكاملة تحتاج مفتاح Claude.'
    : 'This is a prepared demo answer; full answers need a Claude key.';
  return {
    answer: `${planText} ${postsText} ${note}`,
    links: [plan ? 'calendar' : 'strategy'],
  };
}
