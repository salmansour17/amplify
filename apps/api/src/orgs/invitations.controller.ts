import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Req } from '@nestjs/common';
import type { PrismaClient, Role, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { identity } from '@amplify/core';
import type { Mailer } from '../mail/index.js';
import { MAILER } from '../mail/index.js';
import type { TenancyRequest } from '../tenancy/index.js';
import { DB, MemberRole, RequireRole, Tenant, UserScoped } from '../tenancy/index.js';
import { actor } from './actor.js';

/** Where the web app runs, for the links in invitation emails. */
export function appUrl(): string {
  return (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
}

/**
 * Invitations by email (P0-16). Admins invite, list and revoke within their organisation; the
 * invitee, signed in with the invited address, previews and accepts by the link's token.
 */
@Controller()
export class InvitationsController {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(MAILER) private readonly mailer: Mailer,
  ) {}

  /**
   * Creates the invitation and emails the link. The link is also in the answer, so an admin can
   * pass it on by hand; it only works for the invited address.
   */
  @RequireRole('admin')
  @Post('orgs/:orgId/invitations')
  async invite(@Tenant() tenant: TenantContext, @MemberRole() role: Role, @Body() body: unknown) {
    const created = await withTenant(this.db, tenant, (tx) =>
      identity.inviteMember(tx, tenant.orgId, actor(tenant, role), body),
    );
    const link = `${appUrl()}/invite/${created.token}`;
    await this.mailer.send({
      to: created.invitation.email,
      ...identity.invitationEmail({
        locale: created.organization.locale,
        organization: created.organization.name,
        role: created.invitation.role,
        link,
      }),
    });
    return { ...created.invitation, link };
  }

  @RequireRole('admin')
  @Get('orgs/:orgId/invitations')
  list(@Tenant() tenant: TenantContext) {
    return withTenant(this.db, tenant, (tx) => identity.listInvitations(tx, tenant.orgId));
  }

  @RequireRole('admin')
  @Delete('orgs/:orgId/invitations/:invitationId')
  @HttpCode(204)
  async revoke(
    @Tenant() tenant: TenantContext,
    @MemberRole() role: Role,
    @Param('invitationId') invitationId: string,
  ): Promise<void> {
    await withTenant(this.db, tenant, (tx) =>
      identity.revokeInvitation(tx, tenant.orgId, actor(tenant, role), invitationId),
    );
  }

  @UserScoped()
  @Get('invitations/:token')
  preview(@Req() request: TenancyRequest, @Param('token') token: string) {
    return identity.previewInvitation(this.db, token, request.caller?.userId ?? '');
  }

  @UserScoped()
  @Post('invitations/:token/accept')
  @HttpCode(200)
  accept(@Req() request: TenancyRequest, @Param('token') token: string) {
    return identity.acceptInvitation(this.db, token, request.caller?.userId ?? '');
  }
}
