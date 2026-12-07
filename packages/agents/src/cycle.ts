import type { CriticReview, Draft, Format, Idea, Platform, StrategyPlan } from '@amplify/shared';
import { FORMATS, PLATFORMS } from '@amplify/shared';
import { z } from 'zod';
import type { BrandContext } from './brand-context.js';
import { renderBrandContext } from './brand-context.js';
import type { AgentCall } from './client.js';

// The weekly cycle's agents (Phase 2, demo scope): ideation, the critic and production. Each has
// a Claude call and a prepared demo writer that builds its output by code (ADR 18). Every output
// goes through the guardrails before a person sees it.

export const IDEATION_PROMPT_VERSION = 'ideation@2';
export const CRITIC_PROMPT_VERSION = 'critic@2';
export const PRODUCTION_PROMPT_VERSION = 'production@2';

const text = (max: number) => z.string().trim().min(1).max(max);

export const IdeaSchema = z.object({
  title: text(160),
  audience: text(120),
  pillar: text(80),
  platform: z.enum(PLATFORMS),
  format: z.enum(FORMATS),
  angle: text(600),
}) satisfies z.ZodType<Idea>;

export const CriticReviewSchema = z.object({
  score: z.number().int().min(1).max(5),
  strengths: text(600),
  risks: z.string().trim().max(600),
  recommended: z.boolean(),
}) satisfies z.ZodType<CriticReview>;

export const DraftSchema = z.object({
  platform: z.enum(PLATFORMS),
  format: z.enum(FORMATS),
  caption: text(5000),
  hashtags: z
    .array(
      z
        .string()
        .trim()
        .regex(/^#[\p{L}\p{N}_]+$/u),
    )
    .max(30),
  slides: z.array(text(400)).max(10),
  dataRequests: z.array(text(400)).max(10),
}) satisfies z.ZodType<Draft>;

const planText = (plan: StrategyPlan) =>
  [
    `Summary: ${plan.summary}`,
    `Pillars:\n${plan.pillars.map((p) => `- ${p.name} (for ${p.audiences.join(', ')}): ${p.description}`).join('\n')}`,
    `Channels:\n${plan.channels.map((c) => `- ${c.platform}, ${String(c.postsPerWeek)} a week: ${c.role}`).join('\n')}`,
  ].join('\n');

const RULES = `Never invent numbers, names, quotes or testimonials; use only the facts given. Write a number exactly as the facts give it: a time given as 22:00 stays 22:00, never 10 at night. Do not number slides or steps. When a post needs a fact that is not there, add a data request instead of guessing. Write each idea or draft in its audience's language and dialect.`;

export function ideationCall(
  context: BrandContext,
  plan: StrategyPlan,
  count: number,
): AgentCall<{ ideas: Idea[] }> {
  return {
    step: 'ideation',
    promptVersion: IDEATION_PROMPT_VERSION,
    brandContext: renderBrandContext(context),
    system: `You are the ideation agent of a small marketing team. Propose post ideas for this week from the approved monthly plan. Each idea speaks to exactly one audience (named exactly as given), serves one pillar of the plan (named exactly), and uses one of the plan's channels. ${RULES}`,
    messages: [
      {
        role: 'user',
        content: `The approved plan:\n${planText(plan)}\n\nPropose ${String(count)} ideas.`,
      },
    ],
    output: z.object({ ideas: z.array(IdeaSchema).min(1).max(12) }),
  };
}

export function criticCall(
  context: BrandContext,
  ideas: Idea[],
): AgentCall<{ reviews: CriticReview[] }> {
  return {
    step: 'critic',
    promptVersion: CRITIC_PROMPT_VERSION,
    brandContext: renderBrandContext(context),
    system: `You are the critic of a small marketing team; you did not write these ideas. Score each idea from 1 to 5 for fit with its audience, the brand's voice and the plan, and for risk of claims without facts. Name its strengths and risks, and recommend the best ones. Return one review per idea, in the same order. ${RULES}`,
    messages: [{ role: 'user', content: JSON.stringify({ ideas }) }],
    output: z.object({ reviews: z.array(CriticReviewSchema) }),
  };
}

export function productionCall(
  context: BrandContext,
  ideas: Idea[],
): AgentCall<{ drafts: Draft[] }> {
  return {
    step: 'production',
    promptVersion: PRODUCTION_PROMPT_VERSION,
    brandContext: renderBrandContext(context),
    system: `You are the production agent of a small marketing team. Write one ready-to-review draft per approved idea, in the same order: the caption in the audience's language and dialect, hashtags within the brand's limit, slide texts for carousels, and data requests for any fact the draft needs that is not given. ${RULES}`,
    messages: [{ role: 'user', content: JSON.stringify({ ideas }) }],
    output: z.object({ drafts: z.array(DraftSchema) }),
  };
}

// The prepared demo writers.

type Language = 'ar' | 'en';

interface Template {
  title: (brand: string, pillar: string) => string;
  angle: (audience: string) => string;
  body: string;
  /** A data request the draft carries, when the post needs a fact. */
  request: string | null;
}

const TEMPLATES: Record<Language, Template[]> = {
  en: [
    {
      title: (brand) => `A morning at ${brand}`,
      angle: (audience) => `A real moment from the day, told the way ${audience} talk.`,
      body: 'This is what the first hour looks like here. No filters, just the day starting.',
      request: null,
    },
    {
      title: (_brand, pillar) => `${pillar}: what you ask us most`,
      angle: (audience) => `Answer the question ${audience} ask most, using only checked facts.`,
      body: 'You asked, so here is the answer.',
      request: 'What do customers ask most often? Add the answer as a fact so the post can say it.',
    },
    {
      title: (_brand, pillar) => `${pillar}: behind the counter`,
      angle: () => 'The people and how things are made, without claims.',
      body: 'Meet the hands behind what you order.',
      request: null,
    },
    {
      title: () => 'Your favourite, your way',
      angle: (audience) => `Invite ${audience} to share how they order. No prizes, no promises.`,
      body: 'Everyone has their own way. What is yours?',
      request: null,
    },
    {
      title: (brand) => `This week at ${brand}`,
      angle: () => 'What is new this week, only if it is a checked fact.',
      body: 'Here is what is new this week.',
      request: 'What is new this week? Add it as a fact so the post can name it.',
    },
    {
      title: () => 'Why we do it this way',
      angle: () => 'One choice the brand made and why, in its own voice.',
      body: 'Some things we will not rush. Here is one of them.',
      request: null,
    },
  ],
  ar: [
    {
      title: (brand) => `صباح في ${brand}`,
      angle: (audience) => `لحظة حقيقية من اليوم، بالطريقة التي يحكي فيها ${audience}.`,
      body: 'هكذا تبدو الساعة الأولى عندنا. بلا فلاتر، فقط بداية اليوم.',
      request: null,
    },
    {
      title: (_brand, pillar) => `${pillar}: أكثر سؤال يصلنا`,
      angle: (audience) => `نجيب عن أكثر سؤال يسأله ${audience}، من الحقائق المؤكدة فقط.`,
      body: 'سألتونا، وهذا الجواب.',
      request: 'ما أكثر سؤال يسأله الزبائن؟ أضف الجواب كحقيقة حتى يذكره المنشور.',
    },
    {
      title: (_brand, pillar) => `${pillar}: من وراء الكاونتر`,
      angle: () => 'الناس وطريقة العمل، بلا ادعاءات.',
      body: 'تعرّفوا على الأيادي التي تحضّر طلبكم.',
      request: null,
    },
    {
      title: () => 'طلبك المفضل، على طريقتك',
      angle: (audience) => `ندعو ${audience} ليشاركونا كيف يطلبون. بلا جوائز ولا وعود.`,
      body: 'لكل واحد طريقته. شو طريقتك؟',
      request: null,
    },
    {
      title: (brand) => `هذا الأسبوع في ${brand}`,
      angle: () => 'الجديد هذا الأسبوع، فقط إن كان حقيقة مؤكدة.',
      body: 'هذا الجديد عندنا هذا الأسبوع.',
      request: 'ما الجديد هذا الأسبوع؟ أضفه كحقيقة حتى يسمّيه المنشور.',
    },
    {
      title: () => 'ليش نعملها بهالطريقة',
      angle: () => 'قرار واحد اتخذته العلامة وسببه، بصوتها.',
      body: 'في أشياء ما بنستعجلها. هذه واحدة منها.',
      request: null,
    },
  ],
};

const CTA: Record<Language, string> = {
  en: 'Tell us in the comments.',
  ar: 'احكولنا بالتعليقات.',
};

const COPY: Record<Language, { strong: string; general: string; factRisk: string; none: string }> =
  {
    en: {
      strong: 'Speaks to one audience on its own channel, in the brand voice.',
      general: 'Fits the plan; could be sharper for one audience.',
      factRisk: 'Needs a checked fact before it can say anything specific.',
      none: '',
    },
    ar: {
      strong: 'يخاطب جمهورًا واحدًا على قناته، بصوت العلامة.',
      general: 'يناسب الخطة، ويمكن أن يكون أدق لجمهور واحد.',
      factRisk: 'يحتاج حقيقة مؤكدة قبل أن يقول شيئًا محددًا.',
      none: '',
    },
  };

const FORMAT_FOR: Partial<Record<Platform, Format>> = {
  instagram: 'carousel',
  tiktok: 'reel',
  youtube: 'reel',
  facebook: 'static',
  linkedin: 'text',
  x: 'text',
};

function languageOf(context: BrandContext, audienceName: string): Language {
  const audience = context.audiences.find((a) => a.name === audienceName);
  const language = audience?.language ?? context.brand.locale;
  return language === 'en' ? 'en' : 'ar';
}

/** Which template an idea came from, so the demo critic and producer can follow it. */
function templateOf(context: BrandContext, idea: Idea): Template | undefined {
  const templates = TEMPLATES[languageOf(context, idea.audience)];
  return templates.find((t) => t.title(context.brand.name, idea.pillar) === idea.title);
}

/** Demo ideation: one idea per template, walking through the plan's pillars and channels. */
export function demoIdeas(context: BrandContext, plan: StrategyPlan, count = 6): Idea[] {
  const pillars = plan.pillars.length
    ? plan.pillars
    : [{ name: context.brand.name, description: '', audiences: [] }];
  const channels = plan.channels.map((channel) => channel.platform);
  const ideas: Idea[] = [];
  for (let index = 0; index < count; index += 1) {
    const pillar = pillars[index % pillars.length];
    if (!pillar) break;
    const audience =
      pillar.audiences[index % Math.max(pillar.audiences.length, 1)] ??
      context.audiences[0]?.name ??
      context.brand.name;
    const uses = context.audiences.find((a) => a.name === audience)?.platforms ?? [];
    const platform =
      channels.find((c) => uses.includes(c)) ??
      channels[index % Math.max(channels.length, 1)] ??
      'instagram';
    const language = languageOf(context, audience);
    const template = TEMPLATES[language][index % TEMPLATES[language].length];
    if (!template) break;
    ideas.push({
      title: template.title(context.brand.name, pillar.name),
      audience,
      pillar: pillar.name,
      platform,
      format: FORMAT_FOR[platform] ?? 'static',
      angle: template.angle(audience),
    });
  }
  return ideas;
}

/** Demo critic: higher scores for ideas that need no missing fact; recommends the best four. */
export function demoCritique(context: BrandContext, ideas: Idea[]): CriticReview[] {
  const scored = ideas.map((idea, index) => {
    const language = languageOf(context, idea.audience);
    const template = templateOf(context, idea);
    const needsFact = template?.request !== null && template?.request !== undefined;
    const singleAudience =
      context.audiences.length === 0 || context.audiences.some((a) => a.name === idea.audience);
    const score = needsFact ? 3 : singleAudience ? 5 - (index % 2) : 4;
    return {
      index,
      review: {
        score,
        strengths: score >= 4 ? COPY[language].strong : COPY[language].general,
        risks: needsFact ? COPY[language].factRisk : COPY[language].none,
        recommended: false,
      },
    };
  });
  const best = [...scored]
    .sort((a, b) => b.review.score - a.review.score || a.index - b.index)
    .slice(0, 4)
    .map((entry) => entry.index);
  return scored.map(({ index, review }) => ({ ...review, recommended: best.includes(index) }));
}

const hashtagOf = (name: string) => `#${name.replace(/[^\p{L}\p{N}_]+/gu, '')}`;

/** Demo production: a caption, slides for carousels and the template's data request. */
export function demoDrafts(context: BrandContext, ideas: Idea[]): Draft[] {
  const limit = context.kit.hashtagLimit ?? 3;
  return ideas.map((idea) => {
    const language = languageOf(context, idea.audience);
    const template = templateOf(context, idea);
    const body = template?.body ?? idea.angle;
    const hashtags = [hashtagOf(context.brand.name), hashtagOf(idea.pillar)]
      .filter((tag, i, all) => tag.length > 1 && all.indexOf(tag) === i)
      .slice(0, Math.max(limit, 0));
    return {
      platform: idea.platform,
      format: idea.format,
      caption: `${idea.title}\n\n${body}\n\n${CTA[language]}`,
      hashtags,
      slides: idea.format === 'carousel' ? [idea.title, body, CTA[language]] : [],
      dataRequests: template?.request ? [template.request] : [],
    };
  });
}
