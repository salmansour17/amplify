-- CreateEnum
CREATE TYPE "Register" AS ENUM ('formal', 'neutral', 'casual');

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('instagram', 'facebook', 'tiktok', 'linkedin', 'x', 'youtube', 'whatsapp', 'email');

-- CreateTable
CREATE TABLE "audiences" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "language" "locale" NOT NULL,
    "dialect" TEXT NOT NULL,
    "register" "Register" NOT NULL DEFAULT 'neutral',
    "platforms" "Platform"[],
    "tone_notes" TEXT,
    "example_posts" TEXT[],
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "audiences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audiences_org_id_brand_id_idx" ON "audiences"("org_id", "brand_id");

-- AddForeignKey
ALTER TABLE "audiences" ADD CONSTRAINT "audiences_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audiences" ADD CONSTRAINT "audiences_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;


-- An audience cannot be saved without a language and a dialect of that language (P1-03).
-- The list matches DIALECTS in @amplify/shared; a test keeps the two the same.
ALTER TABLE "audiences" ADD CONSTRAINT "audiences_dialect_fits_language" CHECK (
  (language = 'ar' AND dialect IN ('ar-JO', 'ar-EG', 'ar-SA', 'ar-AE', 'ar-MSA'))
  OR (language = 'en' AND dialect IN ('en-GB', 'en-US'))
);
ALTER TABLE "audiences" ADD CONSTRAINT "audiences_name_not_blank" CHECK (btrim(name) <> '');

-- Row-level security (P0-11 rules): the current organisation's audiences only. An audience is
-- archived, not deleted, so past drafts keep their audience; delete is not granted.
ALTER TABLE "audiences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audiences" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "audiences" TO amplify_app;
CREATE POLICY "audiences_tenant" ON "audiences" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
