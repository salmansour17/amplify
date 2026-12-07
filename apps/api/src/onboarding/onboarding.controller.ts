import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands } from '@amplify/core';
import { DomainError } from '@amplify/shared';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';
import type { SiteReader } from './reader.js';
import { SITE_READER } from './reader.js';

/**
 * Onboarding from a website (P1-06, demo scope): `read` proposes facts and audiences from the
 * brand's site without saving anything; `accept` saves what the person ticked.
 */
@Controller('orgs/:orgId/brands/:brandId/onboarding')
export class OnboardingController {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(SITE_READER) private readonly reader: SiteReader,
  ) {}

  @RequireRole('editor')
  @Post('read')
  @HttpCode(200)
  async read(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Body() body: unknown,
  ) {
    const { url } = await withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      return parseBody(brands.OnboardingReadInput, body);
    });
    const reading = await this.reader.read(url);
    if (!reading) {
      throw new DomainError('conflict', 'site_unreadable', 'Amplify could not read this site');
    }
    return reading;
  }

  @RequireRole('editor')
  @Post('accept')
  @HttpCode(200)
  accept(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, async (tx) => {
      // The brand is checked before the body, so another organisation learns nothing.
      await brands.getBrand(tx, tenant.orgId, brandId);
      const input = parseBody(brands.OnboardingAcceptInput, body);
      return brands.acceptOnboarding(tx, tenant.orgId, tenant.userId ?? '', brandId, input);
    });
  }
}
