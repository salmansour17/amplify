import { Controller, Get, Inject, Req } from '@nestjs/common';
import type { Locale, PrismaClient, Role } from '@amplify/db';
import { withUser } from '@amplify/db';
import type { TenancyRequest } from '../tenancy/index.js';
import { DB, UserScoped } from '../tenancy/index.js';

export interface MeResponse {
  id: string;
  email: string;
  name: string | null;
  locale: Locale;
  organizations: { id: string; name: string; role: Role }[];
}

/** The signed-in user and the organisations they belong to. The first route that needs sign-in. */
@UserScoped()
@Controller('me')
export class MeController {
  constructor(@Inject(DB) private readonly db: PrismaClient) {}

  @Get()
  async me(@Req() request: TenancyRequest): Promise<MeResponse> {
    const userId = request.caller?.userId ?? '';
    return withUser(this.db, userId, async (tx) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { memberships: { include: { org: true }, orderBy: { createdAt: 'asc' } } },
      });
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        locale: user.locale,
        organizations: user.memberships.map((membership) => ({
          id: membership.org.id,
          name: membership.org.name,
          role: membership.role,
        })),
      };
    });
  }
}
