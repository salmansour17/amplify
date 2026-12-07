import { Logger } from '@nestjs/common';
import type { OnboardingDraft, OnboardingFinding } from '@amplify/agents';
import { ClaudeClient, checkOnboarding, onboardingCall } from '@amplify/agents';
import { runLive } from '../agent-runs.js';

/** What the site says, as Claude read it, and what the guardrails found in it. */
export interface SiteReading extends OnboardingDraft {
  url: string;
  findings: OnboardingFinding[];
}

/**
 * Reads a business's website for onboarding (P1-06). Returns null when the site cannot be read;
 * there is no prepared stand-in, because facts about a real business cannot be made up.
 */
export interface SiteReader {
  read(url: string): Promise<SiteReading | null>;
}

export const SITE_READER = Symbol('SITE_READER');

/** Without a Claude key nothing can read the site. */
export class NoSiteReader implements SiteReader {
  read() {
    return Promise.resolve(null);
  }
}

export class ClaudeSiteReader implements SiteReader {
  constructor(private readonly client = new ClaudeClient()) {}

  async read(url: string) {
    const live = await runLive(this.client, onboardingCall(url), 150_000);
    // Nothing found means the site could not be read; the note Claude wrote then is not a voice.
    if (!live || live.output.facts.length + live.output.audiences.length === 0) {
      new Logger('Onboarding').warn(`Could not read ${url}.`);
      return null;
    }
    return { ...live.output, url, findings: checkOnboarding(live.output, url) };
  }
}

export function siteReaderFor(env: NodeJS.ProcessEnv = process.env): SiteReader {
  return env.ANTHROPIC_API_KEY?.trim() ? new ClaudeSiteReader() : new NoSiteReader();
}
