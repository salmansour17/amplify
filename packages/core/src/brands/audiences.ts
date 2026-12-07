import type { Audience, Locale, Platform, Register, TenantTx } from '@amplify/db';
import {
  DIALECTS,
  DomainError,
  MAX_EXAMPLE_POSTS,
  PLATFORMS,
  REGISTERS,
  dialectFits,
  isUuid,
} from '@amplify/shared';
import { z } from 'zod';
import { recordAudit } from '../audit/index.js';
import { getBrand } from './brands.js';

// Audiences (P1-03, ARCHITECTURE section 6 `segment`): who a brand speaks to, in which language
// and dialect, how formally and where. An audience cannot be saved without a language and a
// dialect of that language; the database checks the same rule.

const name = z.string().trim().min(1).max(120);
const language = z.enum(Object.keys(DIALECTS) as ['ar', 'en']);
const dialect = z.string().trim().min(1).max(20);
const register = z.enum(REGISTERS);
const platforms = z
  .array(z.enum(PLATFORMS))
  .max(PLATFORMS.length)
  .refine((list) => new Set(list).size === list.length, { error: 'Each platform once' });
const toneNotes = z.string().trim().max(2000);
const examplePosts = z.array(z.string().trim().min(1).max(2200)).max(MAX_EXAMPLE_POSTS);

const fits = (input: { language?: Locale; dialect?: string }) =>
  input.language === undefined ||
  input.dialect === undefined ||
  dialectFits(input.language, input.dialect);
const FITS = { error: 'Choose a dialect of the chosen language', path: ['dialect'] };

export const CreateAudienceInput = z
  .strictObject({
    name,
    language,
    dialect,
    register: register.optional(),
    platforms: platforms.optional(),
    toneNotes: toneNotes.optional(),
    examplePosts: examplePosts.optional(),
  })
  .refine(fits, FITS);
export type CreateAudienceInput = z.infer<typeof CreateAudienceInput>;

/** A change to an audience. A new language needs a dialect of it in the same change. */
export const UpdateAudienceInput = z
  .strictObject({
    name: name.optional(),
    language: language.optional(),
    dialect: dialect.optional(),
    register: register.optional(),
    platforms: platforms.optional(),
    toneNotes: toneNotes.nullable().optional(),
    examplePosts: examplePosts.optional(),
  })
  .refine((input) => Object.keys(input).length > 0, { error: 'Give something to change' })
  .refine((input) => input.language === undefined || input.dialect !== undefined, FITS)
  .refine(fits, FITS);
export type UpdateAudienceInput = z.infer<typeof UpdateAudienceInput>;

export interface AudienceView {
  id: string;
  brandId: string;
  name: string;
  language: Locale;
  dialect: string;
  register: Register;
  platforms: Platform[];
  toneNotes: string | null;
  examplePosts: string[];
  archived: boolean;
}

const view = (audience: Audience): AudienceView => ({
  id: audience.id,
  brandId: audience.brandId,
  name: audience.name,
  language: audience.language,
  dialect: audience.dialect,
  register: audience.register,
  platforms: audience.platforms,
  toneNotes: audience.toneNotes,
  examplePosts: audience.examplePosts,
  archived: audience.archivedAt !== null,
});

async function findAudience(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  audienceId: string,
): Promise<Audience> {
  const audience =
    isUuid(audienceId) && isUuid(brandId)
      ? await tx.audience.findFirst({ where: { id: audienceId, orgId, brandId } })
      : null;
  if (!audience) throw new DomainError('not_found', 'audience_not_found', 'No such audience');
  return audience;
}

const audit = (
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  action: 'audience.created' | 'audience.updated' | 'audience.archived' | 'audience.restored',
  audience: Audience,
  changed?: string[],
) =>
  recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action,
    target: { type: 'audience', id: audience.id },
    metadata: {
      brandId: audience.brandId,
      name: audience.name,
      ...(changed ? { changed } : {}),
    },
  });

/** One audience of a brand. */
export async function getAudience(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  audienceId: string,
): Promise<AudienceView> {
  return view(await findAudience(tx, orgId, brandId, audienceId));
}

/** A brand's audiences by name; archived ones only when asked. */
export async function listAudiences(
  tx: TenantTx,
  orgId: string,
  brandId: string,
  options: { includeArchived?: boolean } = {},
): Promise<AudienceView[]> {
  await getBrand(tx, orgId, brandId);
  const audiences = await tx.audience.findMany({
    where: { orgId, brandId, ...(options.includeArchived ? {} : { archivedAt: null }) },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  return audiences.map(view);
}

export async function createAudience(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  input: CreateAudienceInput,
): Promise<AudienceView> {
  await getBrand(tx, orgId, brandId);
  const audience = await tx.audience.create({
    data: {
      orgId,
      brandId,
      name: input.name,
      language: input.language,
      dialect: input.dialect,
      register: input.register ?? 'neutral',
      platforms: input.platforms ?? [],
      toneNotes: input.toneNotes ? input.toneNotes : null,
      examplePosts: input.examplePosts ?? [],
    },
  });
  await audit(tx, orgId, actorUserId, 'audience.created', audience);
  return view(audience);
}

export async function updateAudience(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  audienceId: string,
  input: UpdateAudienceInput,
): Promise<AudienceView> {
  const before = await findAudience(tx, orgId, brandId, audienceId);
  // A dialect alone must still fit the audience's language.
  if (!dialectFits(input.language ?? before.language, input.dialect ?? before.dialect)) {
    throw new DomainError('invalid', 'dialect_mismatch', 'Choose a dialect of the language');
  }
  const audience = await tx.audience.update({
    where: { id: before.id },
    data: {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.language === undefined ? {} : { language: input.language }),
      ...(input.dialect === undefined ? {} : { dialect: input.dialect }),
      ...(input.register === undefined ? {} : { register: input.register }),
      ...(input.platforms === undefined ? {} : { platforms: input.platforms }),
      ...(input.toneNotes === undefined ? {} : { toneNotes: input.toneNotes || null }),
      ...(input.examplePosts === undefined ? {} : { examplePosts: input.examplePosts }),
    },
  });
  await audit(tx, orgId, actorUserId, 'audience.updated', audience, Object.keys(input));
  return view(audience);
}

/** Archives an audience: agents stop writing for it, and past drafts keep it. */
export async function archiveAudience(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  audienceId: string,
): Promise<AudienceView> {
  const before = await findAudience(tx, orgId, brandId, audienceId);
  if (before.archivedAt) return view(before);
  const audience = await tx.audience.update({
    where: { id: before.id },
    data: { archivedAt: new Date() },
  });
  await audit(tx, orgId, actorUserId, 'audience.archived', audience);
  return view(audience);
}

export async function restoreAudience(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  audienceId: string,
): Promise<AudienceView> {
  const before = await findAudience(tx, orgId, brandId, audienceId);
  if (!before.archivedAt) return view(before);
  const audience = await tx.audience.update({
    where: { id: before.id },
    data: { archivedAt: null },
  });
  await audit(tx, orgId, actorUserId, 'audience.restored', audience);
  return view(audience);
}
