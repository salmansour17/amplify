import type { Platform, StrategyPlan } from '@amplify/shared';
import { PLATFORMS } from '@amplify/shared';
import { z } from 'zod';
import type { BrandContext } from './brand-context.js';
import { renderBrandContext } from './brand-context.js';
import type { AgentCall } from './client.js';

// The strategist (P1-09): a monthly plan from the brand context. `strategistCall` is the Claude
// call; `demoPlan` is the prepared plan used when no Claude key is set (ADR 18). Both go through
// `checkPlan` before anyone sees them.

export const STRATEGIST_PROMPT_VERSION = 'strategist@1';

const short = z.string().trim().min(1).max(400);

export const StrategyPlanSchema = z.object({
  summary: z.string().trim().min(1).max(1200),
  goals: z
    .array(z.object({ goal: short, kpi: short, target: z.string().trim().max(120).nullable() }))
    .min(1)
    .max(5),
  pillars: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        description: short,
        audiences: z.array(z.string().trim().min(1).max(120)).max(10),
      }),
    )
    .min(1)
    .max(6),
  channels: z
    .array(
      z.object({
        platform: z.enum(PLATFORMS),
        role: short,
        postsPerWeek: z.number().int().min(0).max(21),
      }),
    )
    .min(1)
    .max(PLATFORMS.length),
  keyDates: z
    .array(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        name: z.string().trim().min(1).max(120),
        angle: short,
        source: z.string().trim().max(2048).nullable(),
      }),
    )
    .max(10),
  dataRequests: z.array(short).max(10),
}) satisfies z.ZodType<StrategyPlan>;

const INSTRUCTIONS = `You are the strategist of a small marketing team. Write next month's marketing plan for the brand described above.

The plan has: a short summary; up to 5 goals, each with a KPI in words and a target; up to 6 content pillars, each naming the audiences it speaks to (use the audience names exactly as given); the channel mix with what each channel is for and how many posts a week; key dates in the month that matter to this brand; and data requests.

Rules you must follow:
- Never invent numbers, names, quotes or testimonials. A target is a number only when a fact given above is its baseline; otherwise set the target to null and add a data request asking for the figure.
- Only use channels the brand's audiences use.
- Every key date must fall inside the month and have a source: a URL of a well known public page about that date. If you are not certain of a date or of its source, leave it out.
- Write in the brand's main language.`;

/** The Claude call for a monthly plan. `month` is YYYY-MM. */
export function strategistCall(context: BrandContext, month: string): AgentCall<StrategyPlan> {
  return {
    step: 'strategist',
    promptVersion: STRATEGIST_PROMPT_VERSION,
    brandContext: renderBrandContext(context),
    system: INSTRUCTIONS,
    messages: [{ role: 'user', content: `Write the plan for ${month}.` }],
    output: StrategyPlanSchema,
  };
}

/**
 * Fixed-date days the demo plan can point to, each with a public source. Months are 1 to 12.
 * Only dates that fall on the same day every year are here, so none needs checking each year.
 */
const KEY_DATES: { month: number; day: number; en: string; ar: string; source: string }[] = [
  {
    month: 1,
    day: 1,
    en: "New Year's Day",
    ar: 'رأس السنة الميلادية',
    source: 'https://en.wikipedia.org/wiki/New_Year%27s_Day',
  },
  {
    month: 2,
    day: 14,
    en: "Valentine's Day",
    ar: 'عيد الحب',
    source: 'https://en.wikipedia.org/wiki/Valentine%27s_Day',
  },
  {
    month: 3,
    day: 21,
    en: "Mother's Day in the Arab world",
    ar: 'عيد الأم',
    source: 'https://en.wikipedia.org/wiki/Mother%27s_Day',
  },
  {
    month: 5,
    day: 25,
    en: 'Independence Day of Jordan',
    ar: 'عيد الاستقلال الأردني',
    source: 'https://en.wikipedia.org/wiki/Independence_Day_(Jordan)',
  },
  {
    month: 7,
    day: 23,
    en: 'Revolution Day in Egypt',
    ar: 'ذكرى ثورة 23 يوليو',
    source: 'https://en.wikipedia.org/wiki/Revolution_Day_(Egypt)',
  },
  {
    month: 10,
    day: 1,
    en: 'International Coffee Day',
    ar: 'اليوم العالمي للقهوة',
    source: 'https://en.wikipedia.org/wiki/International_Coffee_Day',
  },
  {
    month: 12,
    day: 25,
    en: 'Christmas Day',
    ar: 'عيد الميلاد المجيد',
    source: 'https://en.wikipedia.org/wiki/Christmas',
  },
  {
    month: 12,
    day: 31,
    en: "New Year's Eve",
    ar: 'ليلة رأس السنة',
    source: 'https://en.wikipedia.org/wiki/New_Year%27s_Eve',
  },
];

const COPY = {
  en: {
    summary: (brand: string) =>
      `A steady month for ${brand}: each audience hears from the brand on its own channels, in its own dialect, and every claim stays with checked facts. Targets wait for last month's figures.`,
    goals: [
      { goal: 'Be seen by more of each audience', kpi: 'Reach per post on each channel' },
      { goal: 'Turn interest into visits and messages', kpi: 'Messages and enquiries per week' },
    ],
    pillarFor: (audience: string) => `For ${audience}`,
    pillarBody: (notes: string | null) =>
      notes ?? 'Posts written for this audience alone, in its dialect and register.',
    behindName: 'Behind the scenes',
    behindBody: 'The people, the place and how things are made, told without claims.',
    role: (index: number) =>
      index === 0 ? 'The main channel: most posts and stories' : 'Supports the main channel',
    angle: 'A moment to post about, if it fits the voice',
    baseline:
      'What reach and how many messages did you get last month? Targets need that baseline.',
    noFacts: 'Which facts about your prices, opening hours and offers can posts state?',
  },
  ar: {
    summary: (brand: string) =>
      `شهر ثابت لعلامة ${brand}: كل جمهور يسمع من العلامة على قنواته وبلهجته، وكل معلومة تبقى ضمن الحقائق المؤكدة. الأهداف الرقمية تنتظر أرقام الشهر الماضي.`,
    goals: [
      { goal: 'أن يرانا عدد أكبر من كل جمهور', kpi: 'الوصول لكل منشور على كل قناة' },
      { goal: 'تحويل الاهتمام إلى زيارات ورسائل', kpi: 'الرسائل والاستفسارات كل أسبوع' },
    ],
    pillarFor: (audience: string) => `جمهور ${audience}`,
    pillarBody: (notes: string | null) =>
      notes ?? 'منشورات مكتوبة لهذا الجمهور وحده، بلهجته وأسلوبه.',
    behindName: 'من وراء الكواليس',
    behindBody: 'الناس والمكان وطريقة العمل، بلا ادعاءات.',
    role: (index: number) =>
      index === 0 ? 'القناة الرئيسية: معظم المنشورات والقصص' : 'تدعم القناة الرئيسية',
    angle: 'مناسبة للنشر إن كانت تناسب صوت العلامة',
    baseline: 'كم كان الوصول وعدد الرسائل في الشهر الماضي؟ الأهداف تحتاج هذا الأساس.',
    noFacts: 'ما الحقائق عن الأسعار وساعات العمل والعروض التي يمكن ذكرها في المنشورات؟',
  },
} as const;

/**
 * The prepared demo plan (ADR 18): built by code from the brand context, so it states nothing the
 * brand brain does not hold. Pillars follow the audiences, channels follow their platforms, key
 * dates come from the fixed list with sources, and every missing figure is a data request.
 */
export function demoPlan(context: BrandContext, month: string): StrategyPlan {
  const copy = context.brand.locale === 'en' ? COPY.en : COPY.ar;
  const language = context.brand.locale === 'en' ? 'en' : 'ar';
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  const platforms: Platform[] = [];
  for (const audience of context.audiences) {
    for (const platform of audience.platforms) {
      if (!platforms.includes(platform as Platform)) platforms.push(platform as Platform);
    }
  }
  if (platforms.length === 0) platforms.push('instagram');

  return {
    summary: copy.summary(context.brand.name),
    goals: copy.goals.map((goal) => ({ ...goal, target: null })),
    pillars: [
      ...context.audiences.map((audience) => ({
        name: copy.pillarFor(audience.name).slice(0, 80),
        description: copy.pillarBody(audience.toneNotes),
        audiences: [audience.name],
      })),
      {
        name: copy.behindName,
        description: copy.behindBody,
        audiences: context.audiences.map((audience) => audience.name),
      },
    ],
    channels: platforms.map((platform, index) => ({
      platform,
      role: copy.role(index),
      postsPerWeek: index === 0 ? 3 : 2,
    })),
    keyDates: KEY_DATES.filter((day) => day.month === monthNumber).map((day) => ({
      date: `${String(year)}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`,
      name: day[language],
      angle: copy.angle,
      source: day.source,
    })),
    dataRequests: [copy.baseline, ...(context.facts.length === 0 ? [copy.noFacts] : [])],
  };
}
