-- CreateEnum
CREATE TYPE "FactSource" AS ENUM ('team', 'website', 'document', 'research');

-- CreateTable
CREATE TABLE "facts" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "claim" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "unit" TEXT,
    "source" "FactSource" NOT NULL,
    "source_detail" TEXT,
    "verified_by" UUID,
    "verified_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "retired_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "facts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "facts_org_id_brand_id_idx" ON "facts"("org_id", "brand_id");

-- CreateIndex
CREATE UNIQUE INDEX "brands_id_org_id_key" ON "brands"("id", "org_id");

-- AddForeignKey
ALTER TABLE "facts" ADD CONSTRAINT "facts_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facts" ADD CONSTRAINT "facts_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "facts" ADD CONSTRAINT "facts_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Row-level security (P0-11 rules): the current organisation's facts only. A fact that stops
-- being true is retired, not deleted, so delete is not granted. The foreign key through
-- (brand_id, org_id) means a fact cannot point at another organisation's brand.
ALTER TABLE "facts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "facts" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "facts" TO amplify_app;
CREATE POLICY "facts_tenant" ON "facts" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
