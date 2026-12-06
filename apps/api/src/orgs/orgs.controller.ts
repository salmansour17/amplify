import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import type { PrismaClient, Role, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { identity } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import type { TenancyRequest } from '../tenancy/index.js';
import { DB, MemberRole, RequireRole, Tenant, UserScoped } from '../tenancy/index.js';

/** Organisations and their members (P0-15). Invitations arrive in P0-16. */
@Controller('orgs')
export class OrgsController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  /** Creates an organisation; the caller becomes its owner. */
  @UserScoped()
  @Post()
  create(@Req() request: TenancyRequest, @Body() body: unknown) {
    const input = parseBody(identity.CreateOrganizationInput, body);
    return identity.createOrganization(this.db, request.caller?.userId ?? '', input);
  }

  @RequireRole('reviewer')
  @Get(':orgId')
  get(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, (tx) => identity.getOrganization(tx, tenant.orgId));
  }

  @RequireRole('admin')
  @Patch(':orgId')
  update(@Tenant() tenant: TenantContext, @Body() body: unknown) {
    const input = parseBody(identity.UpdateOrganizationInput, body);
    return withTenant(this.db, tenant, (tx) =>
      identity.updateOrganization(tx, tenant.orgId, input),
    );
  }

  /** Members with their emails: for the people who do the work, not client reviewers. */
  @RequireRole('editor')
  @Get(':orgId/members')
  members(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, (tx) => identity.listMembers(tx, tenant.orgId));
  }

  @RequireRole('admin')
  @Patch(':orgId/members/:memberId')
  changeRole(
    @Tenant() tenant: TenantContext,
    @MemberRole() role: Role,
    @Param('memberId') memberId: string,
    @Body() body: unknown,
  ) {
    return withTenant(this.db, tenant, (tx) =>
      identity.changeRole(tx, tenant.orgId, actor(tenant, role), memberId, body),
    );
  }

  @RequireRole('admin')
  @Delete(':orgId/members/:memberId')
  @HttpCode(204)
  async removeMember(
    @Tenant() tenant: TenantContext,
    @MemberRole() role: Role,
    @Param('memberId') memberId: string,
  ): Promise<void> {
    await withTenant(this.db, tenant, (tx) =>
      identity.removeMember(tx, tenant.orgId, actor(tenant, role), memberId),
    );
  }
}

function actor(tenant: TenantContext, role: Role): identity.Actor {
  return { userId: tenant.userId ?? '', role };
}
