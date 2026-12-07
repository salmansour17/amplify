-- CreateEnum
CREATE TYPE "CycleState" AS ENUM ('awaiting_idea_approval', 'awaiting_draft_approval', 'scheduled');

-- CreateEnum
CREATE TYPE "CycleSource" AS ENUM ('claude', 'demo');

-- CreateEnum
CREATE TYPE "ContentFormat" AS ENUM ('carousel', 'reel', 'static', 'text');

-- CreateEnum
CREATE TYPE "ContentStatus" AS ENUM ('draft', 'approved');

-- CreateTable
CREATE TABLE "cycles" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "week_start" DATE NOT NULL,
    "state" "CycleState" NOT NULL DEFAULT 'awaiting_idea_approval',
    "source" "CycleSource" NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_ideas" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "idea" JSONB NOT NULL,
    "review" JSONB NOT NULL,
    "selected" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "cycle_ideas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_items" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "cycle_id" UUID NOT NULL,
    "idea_id" UUID NOT NULL,
    "platform" "Platform" NOT NULL,
    "format" "ContentFormat" NOT NULL,
    "caption" TEXT NOT NULL,
    "hashtags" TEXT[],
    "slides" TEXT[],
    "data_requests" TEXT[],
    "findings" JSONB NOT NULL DEFAULT '[]',
    "status" "ContentStatus" NOT NULL DEFAULT 'draft',
    "scheduled_for" TIMESTAMPTZ(3),
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "content_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cycles_id_org_id_key" ON "cycles"("id", "org_id");

-- CreateIndex
CREATE UNIQUE INDEX "cycles_org_id_brand_id_week_start_key" ON "cycles"("org_id", "brand_id", "week_start");

-- CreateIndex
CREATE INDEX "cycle_ideas_org_id_cycle_id_idx" ON "cycle_ideas"("org_id", "cycle_id");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_ideas_id_org_id_key" ON "cycle_ideas"("id", "org_id");

-- CreateIndex
CREATE INDEX "content_items_org_id_brand_id_scheduled_for_idx" ON "content_items"("org_id", "brand_id", "scheduled_for");

-- CreateIndex
CREATE INDEX "content_items_org_id_cycle_id_idx" ON "content_items"("org_id", "cycle_id");

-- CreateIndex
CREATE UNIQUE INDEX "strategy_plans_id_org_id_key" ON "strategy_plans"("id", "org_id");

-- AddForeignKey
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_plan_id_org_id_fkey" FOREIGN KEY ("plan_id", "org_id") REFERENCES "strategy_plans"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_ideas" ADD CONSTRAINT "cycle_ideas_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_ideas" ADD CONSTRAINT "cycle_ideas_cycle_id_org_id_fkey" FOREIGN KEY ("cycle_id", "org_id") REFERENCES "cycles"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_cycle_id_org_id_fkey" FOREIGN KEY ("cycle_id", "org_id") REFERENCES "cycles"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_idea_id_org_id_fkey" FOREIGN KEY ("idea_id", "org_id") REFERENCES "cycle_ideas"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A cycle's week starts on a Sunday, the first working day in Jordan and Egypt.
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_week_starts_sunday" CHECK (EXTRACT(DOW FROM week_start) = 0);

-- Row-level security (P0-11 rules): the current organisation's cycles, ideas and posts only.
-- Ideas are replaced when a cycle is ideated again; the app never deletes cycles or posts.
ALTER TABLE "cycles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cycles" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "cycles" TO amplify_app;
CREATE POLICY "cycles_tenant" ON "cycles" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());

ALTER TABLE "cycle_ideas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cycle_ideas" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON "cycle_ideas" TO amplify_app;
CREATE POLICY "cycle_ideas_tenant" ON "cycle_ideas" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());

ALTER TABLE "content_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_items" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "content_items" TO amplify_app;
CREATE POLICY "content_items_tenant" ON "content_items" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
