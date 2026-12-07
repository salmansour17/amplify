import { Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { DomainError } from '@amplify/shared';
import { brands } from '@amplify/core';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/**
 * The brand brain review (P1-08). Everyone sees the score and each section's state; the owner
 * and admins confirm a section, which signs it off as it is now.
 */
@Controller('orgs/:orgId/brands/:brandId/review')
export class BrainReviewController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @RequireRole('reviewer')
  @Get()
  get(@Tenant() tenant: TenantContext, @Param('brandId') brandId: string) {
    return withTenant(this.db, tenant, (tx) => brands.brainReview(tx, tenant.orgId, brandId));
  }

  @RequireRole('admin')
  @Post(':section/confirm')
  @HttpCode(200)
  confirm(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('section') section: string,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      const parsed = brands.BrainSectionInput.safeParse(section);
      if (!parsed.success)
        throw new DomainError('not_found', 'section_not_found', 'No such section');
      return brands.confirmSection(tx, tenant.orgId, tenant.userId ?? '', brandId, parsed.data);
    });
  }
}
