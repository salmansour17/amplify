-- CreateEnum
CREATE TYPE "AutonomyFeature" AS ENUM ('social_posts', 'emails', 'whatsapp', 'comment_replies', 'ads');

-- CreateTable
CREATE TABLE "autonomy_settings" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "feature" "AutonomyFeature" NOT NULL,
    "level" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "autonomy_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "autonomy_pauses" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "paused_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "autonomy_pauses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "autonomy_pauses_org_id_key" ON "autonomy_pauses"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "autonomy_settings_org_id_feature_key" ON "autonomy_settings"("org_id", "feature");

-- AddForeignKey
ALTER TABLE "autonomy_settings" ADD CONSTRAINT "autonomy_settings_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- AddForeignKey
ALTER TABLE "autonomy_pauses" ADD CONSTRAINT "autonomy_pauses_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Levels 1 and 2 exist now; level 3 (act within rules) arrives with ads in P2.
ALTER TABLE "autonomy_settings" ADD CONSTRAINT "autonomy_settings_level_check" CHECK ("level" BETWEEN 1 AND 3);

-- Row-level security (P0-11 rules): the current organisation's settings only. A setting is
-- changed, never deleted (no row means level 1), so delete is not granted.
ALTER TABLE "autonomy_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "autonomy_settings" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "autonomy_settings" TO amplify_app;
CREATE POLICY "autonomy_settings_tenant" ON "autonomy_settings" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());

-- The pause switch: the current organisation's row only. Turning it off sets paused_at to null;
-- the row stays.
ALTER TABLE "autonomy_pauses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "autonomy_pauses" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "autonomy_pauses" TO amplify_app;
CREATE POLICY "autonomy_pauses_tenant" ON "autonomy_pauses" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
