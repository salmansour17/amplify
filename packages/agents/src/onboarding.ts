import { DIALECTS, PLATFORMS, REGISTERS } from '@amplify/shared';
import { z } from 'zod';
import type { AgentCall } from './client.js';
import { WEB_FETCH_TOOL } from './models.js';

// Onboarding from a website (P1-06, demo scope): Claude reads the business's own site and proposes
// facts, each with the page it came from, audiences and a note on the voice. Nothing is saved
// until a person chooses what to keep; facts are then stored unverified (`proposeFact`).
// `checkOnboarding` runs before anyone sees the proposal.

export const ONBOARDING_PROMPT_VERSION = 'onboarding@2';

const DIALECT_CODES = [...DIALECTS.ar, ...DIALECTS.en] as const;

export const OnboardingDraftSchema = z.object({
  facts: z
    .array(
      z.object({
        claim: z.string().trim().min(1).max(200),
        value: z.string().trim().min(1).max(500),
        unit: z.string().trim().max(40).nullable(),
        /** The page the value is written on. */
        sourceUrl: z.string().trim().max(2048),
      }),
    )
    .max(15),
  audiences: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        language: z.enum(['ar', 'en']),
        dialect: z.enum(DIALECT_CODES),
        register: z.enum(REGISTERS),
        platforms: z.array(z.enum(PLATFORMS)).max(PLATFORMS.length),
        toneNotes: z.string().trim().max(500),
      }),
    )
    .max(4),
  voice: z.string().trim().max(600),
});
export type OnboardingDraft = z.infer<typeof OnboardingDraftSchema>;

export interface OnboardingFinding {
  rule: 'source_off_site' | 'dialect_mismatch';
  path: string;
  detail: string;
}

const INSTRUCTIONS = `You set up the brand brain of a small business from its own website, for a marketing team.

Read the website at the address the owner gives with web_fetch: the home page first, then at most three of its own pages that hold facts (about, menu or services, contact, opening hours). Do not read other sites.

Then return:
- facts: what the site states about the business, such as what it sells, prices, opening hours, address, phone, founding year. Copy each value exactly as the page writes it, and give the exact address of the page it is on as sourceUrl. Only facts written on the pages you read; never infer, round or invent one. Leave out anything you are unsure of. Choose facts a marketer would use (products, prices, opening hours, branches, contact, founding year); skip headlines, slogans and menu labels. One value per fact; never join two values with a dash.
- audiences: up to four groups the business clearly speaks to, from what the site says. For each: the language and dialect to write to them in (Arabic or English; for Jordan ar-JO, Egypt ar-EG, Saudi Arabia ar-SA, the Emirates ar-AE, otherwise ar-MSA, en-GB or en-US), the register, the platforms the site links to, and a short tone note.
- voice: two or three sentences on how the business sounds on its site.

Write claims, names and notes in the language the site is written in.`;

/** The host without "www.", so www.example.com and example.com count as the same site. */
const siteOf = (address: string): string | null => {
  try {
    const parsed = new URL(address);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
};

export function onboardingCall(url: string): AgentCall<OnboardingDraft> {
  const site = siteOf(url);
  return {
    step: 'onboarding',
    promptVersion: ONBOARDING_PROMPT_VERSION,
    system: INSTRUCTIONS,
    messages: [{ role: 'user', content: `Our website: ${url}` }],
    output: OnboardingDraftSchema,
    // Only the business's own site can be read.
    tools: [site ? { ...WEB_FETCH_TOOL, allowed_domains: [site] } : WEB_FETCH_TOOL],
  };
}

/**
 * Guardrails for a proposal: every fact must cite a page of the business's own site, and every
 * audience's dialect must belong to its language. A flagged item is shown unticked.
 */
export function checkOnboarding(draft: OnboardingDraft, url: string): OnboardingFinding[] {
  const site = siteOf(url);
  const findings: OnboardingFinding[] = [];
  draft.facts.forEach((fact, index) => {
    const host = siteOf(fact.sourceUrl);
    if (!site || !host || (host !== site && !host.endsWith(`.${site}`))) {
      findings.push({
        rule: 'source_off_site',
        path: `facts.${String(index)}`,
        detail: fact.sourceUrl,
      });
    }
  });
  draft.audiences.forEach((audience, index) => {
    if (!(DIALECTS[audience.language] as readonly string[]).includes(audience.dialect)) {
      findings.push({
        rule: 'dialect_mismatch',
        path: `audiences.${String(index)}`,
        detail: audience.dialect,
      });
    }
  });
  return findings;
}
