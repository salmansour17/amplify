import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, content } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';

/** A brand's posts after approval (P3-04, assisted publishing). */
@Controller('orgs/:orgId/brands/:brandId/content')
export class ContentController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  /** A person posted it on the platform themselves; the address of the post is optional. */
  @RequireRole('editor')
  @Post(':contentId/posted')
  @HttpCode(200)
  markPosted(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Param('contentId') contentId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      const input = parseBody(content.MarkPostedInput, body ?? {});
      return content.markPosted(tx, tenant.orgId, tenant.userId ?? '', brandId, contentId, input);
    });
  }
}
