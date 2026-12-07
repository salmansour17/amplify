-- CreateEnum
CREATE TYPE "PlanStatus" AS ENUM ('draft', 'approved');

-- CreateEnum
CREATE TYPE "PlanSource" AS ENUM ('claude', 'demo');

-- CreateTable
CREATE TABLE "strategy_plans" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "status" "PlanStatus" NOT NULL DEFAULT 'draft',
    "source" "PlanSource" NOT NULL,
    "plan" JSONB NOT NULL,
    "findings" JSONB NOT NULL DEFAULT '[]',
    "usage" JSONB,
    "created_by" UUID,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "strategy_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "strategy_plans_org_id_brand_id_month_key" ON "strategy_plans"("org_id", "brand_id", "month");

-- AddForeignKey
ALTER TABLE "strategy_plans" ADD CONSTRAINT "strategy_plans_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "strategy_plans" ADD CONSTRAINT "strategy_plans_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "strategy_plans" ADD CONSTRAINT "strategy_plans_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "strategy_plans" ADD CONSTRAINT "strategy_plans_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A plan's month is always stored as the first day of that month.
ALTER TABLE "strategy_plans" ADD CONSTRAINT "strategy_plans_month_first_day" CHECK (EXTRACT(DAY FROM month) = 1);

-- Row-level security (P0-11 rules): the current organisation's plans only. A draft is replaced
-- when the strategist writes it again; plans are never deleted by the app.
ALTER TABLE "strategy_plans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "strategy_plans" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "strategy_plans" TO amplify_app;
CREATE POLICY "strategy_plans_tenant" ON "strategy_plans" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
