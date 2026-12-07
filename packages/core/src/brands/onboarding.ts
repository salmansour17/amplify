import type { TenantTx } from '@amplify/db';
import { z } from 'zod';
import type { AudienceView } from './audiences.js';
import { CreateAudienceInput, createAudience } from './audiences.js';
import type { FactView } from './facts.js';
import { proposeFact } from './facts.js';

// Onboarding from a website (P1-06, demo scope). An agent reads the site and proposes facts and
// audiences; a person ticks what is right, and only that is saved here. Facts are stored
// unverified with the page they came from, so each is still a question for the owner.

/** The site to read. */
export const OnboardingReadInput = z.strictObject({
  url: z.url({ protocol: /^https?$/ }).max(2048),
});

export const OnboardingAcceptInput = z
  .strictObject({
    facts: z
      .array(
        z.strictObject({
          claim: z.string().trim().min(1).max(200),
          value: z.string().trim().min(1).max(500),
          unit: z.string().trim().min(1).max(40).nullable().optional(),
          sourceUrl: z.url({ protocol: /^https?$/ }).max(2048),
        }),
      )
      .max(15),
    audiences: z.array(CreateAudienceInput).max(4),
  })
  .refine((input) => input.facts.length + input.audiences.length > 0, {
    error: 'Choose something to add',
  });
export type OnboardingAcceptInput = z.infer<typeof OnboardingAcceptInput>;

/** Saves what the person chose: facts as unverified, audiences as written. */
export async function acceptOnboarding(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  input: OnboardingAcceptInput,
): Promise<{ facts: FactView[]; audiences: AudienceView[] }> {
  const facts: FactView[] = [];
  for (const fact of input.facts) {
    facts.push(
      await proposeFact(tx, orgId, brandId, {
        claim: fact.claim,
        value: fact.value,
        ...(fact.unit ? { unit: fact.unit } : {}),
        source: 'website',
        sourceDetail: fact.sourceUrl,
      }),
    );
  }
  const audiences: AudienceView[] = [];
  for (const audience of input.audiences) {
    audiences.push(await createAudience(tx, orgId, actorUserId, brandId, audience));
  }
  return { facts, audiences };
}
