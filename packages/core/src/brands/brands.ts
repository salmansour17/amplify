import type { Brand, Locale, TenantTx } from '@amplify/db';
import { DomainError, isUuid } from '@amplify/shared';
import { recordAudit } from '../audit/index.js';
import { getOrganization } from '../identity/index.js';
import type { CreateBrandInput, UpdateBrandInput } from './schemas.js';

export interface BrandView {
  id: string;
  name: string;
  locale: Locale;
  website: string | null;
  archived: boolean;
  createdAt: Date;
}

const view = (brand: Brand): BrandView => ({
  id: brand.id,
  name: brand.name,
  locale: brand.locale,
  website: brand.website,
  archived: brand.archivedAt !== null,
  createdAt: brand.createdAt,
});

/** A business markets itself: one active brand. An agency has one per client. */
const ACTIVE_BRANDS_FOR_A_BUSINESS = 1;

async function findBrand(tx: TenantTx, orgId: string, brandId: string): Promise<Brand> {
  const brand = isUuid(brandId)
    ? await tx.brand.findFirst({ where: { id: brandId, orgId } })
    : null;
  if (!brand) throw new DomainError('not_found', 'brand_not_found', 'No such brand');
  return brand;
}

async function checkRoomForAnother(tx: TenantTx, orgId: string): Promise<void> {
  const org = await getOrganization(tx, orgId);
  if (org.kind !== 'business') return;
  const active = await tx.brand.count({ where: { orgId, archivedAt: null } });
  if (active >= ACTIVE_BRANDS_FOR_A_BUSINESS) {
    throw new DomainError(
      'conflict',
      'brand_limit',
      'A business has one brand. An agency account can hold one per client.',
    );
  }
}

/** The organisation's brands, active first and then by name; archived ones only when asked. */
export async function listBrands(
  tx: TenantTx,
  orgId: string,
  options: { includeArchived?: boolean } = {},
): Promise<BrandView[]> {
  const brands = await tx.brand.findMany({
    where: { orgId, ...(options.includeArchived ? {} : { archivedAt: null }) },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  return brands.map(view).sort((a, b) => Number(a.archived) - Number(b.archived));
}

export async function getBrand(tx: TenantTx, orgId: string, brandId: string): Promise<BrandView> {
  return view(await findBrand(tx, orgId, brandId));
}

export async function createBrand(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  input: CreateBrandInput,
): Promise<BrandView> {
  await checkRoomForAnother(tx, orgId);
  const org = await getOrganization(tx, orgId);
  const brand = await tx.brand.create({
    data: {
      orgId,
      name: input.name,
      locale: input.locale ?? org.locale,
      website: input.website ?? null,
    },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'brand.created',
    target: { type: 'brand', id: brand.id },
    metadata: { name: brand.name },
  });
  return view(brand);
}

export async function updateBrand(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
  input: UpdateBrandInput,
): Promise<BrandView> {
  const before = await findBrand(tx, orgId, brandId);
  const brand = await tx.brand.update({
    where: { id: before.id },
    data: {
      ...(input.name === undefined ? {} : { name: input.name }),
      ...(input.locale === undefined ? {} : { locale: input.locale }),
      ...(input.website === undefined ? {} : { website: input.website }),
    },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'brand.updated',
    target: { type: 'brand', id: brand.id },
    metadata: { changed: Object.keys(input) },
  });
  return view(brand);
}

/** Archives a brand: it leaves the switcher and the work stops, but nothing is deleted. */
export async function archiveBrand(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
): Promise<BrandView> {
  const brand = await findBrand(tx, orgId, brandId);
  if (brand.archivedAt) return view(brand);
  const archived = await tx.brand.update({
    where: { id: brand.id },
    data: { archivedAt: new Date() },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'brand.archived',
    target: { type: 'brand', id: brand.id },
  });
  return view(archived);
}

/** Brings an archived brand back, within the organisation's limit. */
export async function restoreBrand(
  tx: TenantTx,
  orgId: string,
  actorUserId: string,
  brandId: string,
): Promise<BrandView> {
  const brand = await findBrand(tx, orgId, brandId);
  if (!brand.archivedAt) return view(brand);
  await checkRoomForAnother(tx, orgId);
  const restored = await tx.brand.update({
    where: { id: brand.id },
    data: { archivedAt: null },
  });
  await recordAudit(tx, {
    orgId,
    actor: { type: 'user', id: actorUserId },
    action: 'brand.restored',
    target: { type: 'brand', id: brand.id },
  });
  return view(restored);
}
