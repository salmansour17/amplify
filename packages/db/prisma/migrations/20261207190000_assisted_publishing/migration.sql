-- AlterEnum
ALTER TYPE "ContentStatus" ADD VALUE 'posted';

-- AlterTable
ALTER TABLE "content_items" ADD COLUMN     "post_url" TEXT,
ADD COLUMN     "posted_at" TIMESTAMPTZ(3),
ADD COLUMN     "posted_by" UUID;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_posted_by_fkey" FOREIGN KEY ("posted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

