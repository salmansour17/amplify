import { Body, Controller, HttpCode, Inject, Param, Post } from '@nestjs/common';
import type { CofounderKnowledge } from '@amplify/agents';
import { ChatInput } from '@amplify/agents';
import type { PrismaClient, TenantContext } from '@amplify/db';
import { withTenant } from '@amplify/db';
import { brands, cycles, strategy } from '@amplify/core';
import { parseBody } from '../http/parse.js';
import { DB, RequireRole, Tenant } from '../tenancy/index.js';
import type { Cofounder } from './cofounder.js';
import { COFOUNDER } from './cofounder.js';

/** How many recent cycles the co-founder reads. */
const CYCLES = 2;

/**
 * The co-founder chat (P4-02, demo scope): one answer to the latest question, from the brand brain
 * and the brand's own plan, cycles and posts. Nothing is stored; the web app keeps the
 * conversation and sends the last messages.
 */
@Controller('orgs/:orgId/brands/:brandId/chat')
export class ChatController {
  constructor(
    @Inject(DB) private readonly db: PrismaClient,
    @Inject(COFOUNDER) private readonly cofounder: Cofounder,
  ) {}

  @RequireRole('reviewer')
  @Post()
  @HttpCode(200)
  async ask(
    @Tenant() tenant: TenantContext,
    @Param('brandId') brandId: string,
    @Body() body: unknown,
  ) {
    const ready = await withTenant(this.db, tenant, async (tx) => {
      await brands.getBrand(tx, tenant.orgId, brandId);
      const { messages } = parseBody(ChatInput, body);
      const now = new Date();
      const month = strategy.nextMonth(now);
      const plan =
        (await strategy.getPlan(tx, tenant.orgId, brandId, month)) ??
        (await strategy.getPlan(tx, tenant.orgId, brandId, now.toISOString().slice(0, 7)));
      const recent = (await cycles.listCycles(tx, tenant.orgId, brandId)).slice(0, CYCLES);
      const views = await Promise.all(
        recent.map((cycle) => cycles.getCycle(tx, tenant.orgId, brandId, cycle.id)),
      );
      const waiting = [
        ...(plan?.status === 'draft' ? [`the plan for ${plan.month} waits for approval`] : []),
        ...views
          .filter((cycle) => cycle.state !== 'scheduled')
          .map((cycle) =>
            cycle.state === 'awaiting_idea_approval'
              ? `ideas for the week of ${cycle.weekStart} wait to be chosen`
              : `drafts for the week of ${cycle.weekStart} wait for approval`,
          ),
      ];
      const knowledge: CofounderKnowledge = {
        today: now.toISOString().slice(0, 10),
        plan: plan
          ? {
              month: plan.month,
              status: plan.status,
              summary: plan.plan.summary,
              goals: plan.plan.goals,
              pillars: plan.plan.pillars.map((pillar) => pillar.name),
              channels: plan.plan.channels,
              keyDates: plan.plan.keyDates,
              dataRequests: plan.plan.dataRequests,
            }
          : null,
        cycles: views.map((cycle) => ({
          weekStart: cycle.weekStart,
          state: cycle.state,
          ideas: cycle.ideas.map((idea) => ({
            title: idea.idea.title,
            audience: idea.idea.audience,
            chosen: idea.selected,
          })),
          posts: cycle.content.map((post) => ({
            platform: post.platform,
            status: post.status,
            scheduledFor: post.scheduledFor?.toISOString() ?? null,
            caption: post.caption,
          })),
        })),
        waiting,
      };
      return {
        messages,
        knowledge,
        context: await brands.brandContext(tx, tenant.orgId, brandId),
      };
    });
    return this.cofounder.answer(ready.context, ready.knowledge, ready.messages);
  }
}
