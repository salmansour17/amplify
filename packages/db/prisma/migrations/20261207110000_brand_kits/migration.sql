-- CreateTable
CREATE TABLE "brand_kits" (
    "id" UUID NOT NULL,
    "org_id" UUID NOT NULL,
    "brand_id" UUID NOT NULL,
    "voice" TEXT,
    "voice_do" TEXT[],
    "voice_dont" TEXT[],
    "banned_phrases" TEXT[],
    "rules" TEXT[],
    "hashtag_limit" INTEGER,
    "colors" TEXT[],
    "fonts" TEXT[],
    "image_style" TEXT,
    "competitors" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "brand_kits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "brand_kits_org_id_idx" ON "brand_kits"("org_id");

-- CreateIndex
CREATE UNIQUE INDEX "brand_kits_brand_id_org_id_key" ON "brand_kits"("brand_id", "org_id");

-- AddForeignKey
ALTER TABLE "brand_kits" ADD CONSTRAINT "brand_kits_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brand_kits" ADD CONSTRAINT "brand_kits_brand_id_org_id_fkey" FOREIGN KEY ("brand_id", "org_id") REFERENCES "brands"("id", "org_id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "brand_kits" ADD CONSTRAINT "brand_kits_hashtag_limit_range" CHECK (
  hashtag_limit IS NULL OR hashtag_limit BETWEEN 0 AND 30
);
ALTER TABLE "brand_kits" ADD CONSTRAINT "brand_kits_competitors_list" CHECK (
  jsonb_typeof(competitors) = 'array'
);

-- Row-level security (P0-11 rules): the current organisation's kits only. A kit is changed,
-- never deleted (the brand's archive keeps it), so delete is not granted.
ALTER TABLE "brand_kits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "brand_kits" FORCE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON "brand_kits" TO amplify_app;
CREATE POLICY "brand_kits_tenant" ON "brand_kits" FOR ALL TO amplify_app
  USING (org_id = app_org_id()) WITH CHECK (org_id = app_org_id());
