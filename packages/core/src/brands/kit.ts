import type { BrandKit as BrandKitRow, Prisma, TenantTx } from '@amplify/db';
import type { BrandContext } from '@amplify/agents';
import { renderBrandContext } from '@amplify/agents';
import type { BrandKit, Competitor } from '@amplify/shared';
import { BRAND_KIT_LIMITS as LIMITS, EMPTY_BRAND_KIT, HEX_COLOR } from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { listAudiences } from './audiences.js';
import { getBrand } from './brands.js';
import { usableFacts } from './facts.js';

// The brand kit (P1-04): voice guide, guardrails, visual identity and competitors, one per brand,
// and the brand context that every agent reads.

const text = (max: number) => z.string().trim().max(max);
/** A list of short lines: blanks dropped, each line once. */
const lines = (maxItems: number) =>
  z
    .array(text(LIMITS.itemLength))
    .transform((items) => [...new Set(items.filter(Boolean))])
    .pipe(z.array(z.string()).max(maxItems));
const optionalText = (max: number) =>
  text(max)
    .nullable()
    .transform((value) => (value ? value : null));
const website = z
  .string()
  .trim()
  .max(2048)
  .pipe(z.url({ protocol: /^https?$/ }));

const competitor = z.strictObject({
  name: z.string().trim().min(1).max(120),
  website: z.union([website, z.literal('').transform(() => null), z.null()]).default(null),
  notes: optionalText(LIMITS.competitorNotes).default(null),
});

/** The whole kit, as the editor saves it. Fields left out keep their empty value. */
export const BrandKitInput = z.strictObject({
  voice: optionalText(LIMITS.voice).default(null),
  voiceDo: lines(LIMITS.listItems).default([]),
  voiceDont: lines(LIMITS.listItems).default([]),
  bannedPhrases: lines(LIMITS.bannedPhrases).default([]),
  rules: lines(LIMITS.listItems).default([]),
  hashtagLimit: z.number().int().min(0).max(LIMITS.hashtagLimit).nullable().default(null),
  colors: z
    .array(z.string().trim().regex(HEX_COLOR))
    .max(LIMITS.colors)
    .transform((colors) => [...new Set(colors.map((color) => color.toUpperCase()))])
    .default([]),
  fonts: lines(LIMITS.fonts).default([]),
  imageStyle: optionalText(LIMITS.imageStyle).default(null),
  competitors: z.array(competitor).max(LIMITS.competitors).default([]),
});
export type BrandKitInput = z.input<typeof BrandKitInput>;

const competitorList = z.array(
  z.object({ name: z.string(), website: z.string().nullable(), notes: z.string().nullable() }),
);

const view = (row: BrandKitRow | null): BrandKit =>
  row
    ? {
        voice: row.voice,
        voiceDo: row.voiceDo,
        voiceDont: row.voiceDont,
        bannedPhrases: row.bannedPhrases,
        rules: row.rules,
        hashtagLimit: row.hashtagLimit,
        colors: row.colors,
        fonts: row.fonts,
        imageStyle: row.imageStyle,
        competitors: competitorList.parse(row.competitors) satisfies Competitor[],
      }
    : EMPTY_BRAND_KIT;

/** A brand's kit; an empty one until someone saves it. */
export async function getBrandKit(tx: TenantTx, orgId: string, brandId: string): Promise<BrandKit> {
  await getBrand(tx, orgId, brandId);
  return view(await tx.brandKit.findFirst({ where: { orgId, brandId } }));
}

/** Saves the whole kit at once, so what the editor saw is what is stored. */
export async function saveBrandKit(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  input: z.output<typeof BrandKitInput>,
): Promise<BrandKit> {
  await getBrand(tx, orgId, brandId);
  const data = {
    ...input,
    competitors: input.competitors as unknown as Prisma.InputJsonArray,
  };
  const row = await tx.brandKit.upsert({
    where: { brandId_orgId: { brandId, orgId } },
    create: { orgId, brandId, ...data },
    update: data,
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'brand_kit.updated',
    target: { type: 'brand', id: brandId },
    metadata: {
      bannedPhrases: input.bannedPhrases.length,
      rules: input.rules.length,
      competitors: input.competitors.length,
    },
  });
  return view(row);
}

/**
 * Everything an agent knows about the brand (P1-04 "shown to every agent"): the brand, its kit,
 * its active audiences and only its usable facts. Agents get the brand through this and
 * `renderBrandContext`, never by reading the tables themselves.
 */
export async function brandContext(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  now = new Date(),
): Promise<BrandContext> {
  const brand = await getBrand(tx, orgId, brandId);
  const [kit, audiences, facts] = await Promise.all([
    getBrandKit(tx, orgId, brandId),
    listAudiences(tx, orgId, brandId),
    usableFacts(tx, orgId, brandId, now),
  ]);
  return {
    brand: { name: brand.name, locale: brand.locale, website: brand.website },
    kit,
    audiences: audiences.map((audience) => ({
      name: audience.name,
      language: audience.language,
      dialect: audience.dialect,
      register: audience.register,
      platforms: audience.platforms,
      toneNotes: audience.toneNotes,
      examplePosts: audience.examplePosts,
    })),
    facts: facts.map((fact) => ({ claim: fact.claim, value: fact.value, unit: fact.unit })),
  };
}

/** The brand context as the agents' prompt text, for the "What agents see" view. */
export async function brandContextText(
  tx: TenantTx,
  orgId: string,
  brandId: string,
): Promise<{ text: string }> {
  return { text: renderBrandContext(await brandContext(tx, orgId, brandId)) };
}
