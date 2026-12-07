-- CreateEnum
CREATE TYPE "BrainSection" AS ENUM ('basics', 'facts', 'audiences', 'voice', 'guardrails', 'visual', 'competitors');

-- CreateTable
CREATE TABLE "brain_reviews" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "section" "BrainSection" NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "confirmed_by" UUID,
    "confirmed_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "brain_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "brain_reviews_org_id_brand_id_section_key" ON "brain_reviews"("org_id", "brand_id", "section");

-- AddForeignKey
ALTER TABLE "brain_reviews" ADD CONSTRAINT "brain_reviews_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brain_reviews" ADD CONSTRAINT "brain_reviews_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brain_reviews" ADD CONSTRAINT "brain_reviews_confirmed_by_fkey" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Row-level security (P0-11 rules): the current organisation's reviews only. A confirmation is
-- replaced when the section is confirmed again, never deleted.
ALTER TABLE "brain_reviews" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "brain_reviews" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "brain_reviews" TO amplify_app;
CREATE POLICY "brain_reviews_tenant" ON "brain_reviews" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
