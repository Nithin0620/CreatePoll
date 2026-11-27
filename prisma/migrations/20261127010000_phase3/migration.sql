-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PollType" ADD VALUE 'DATE_TIME';
ALTER TYPE "PollType" ADD VALUE 'RANKED';
ALTER TYPE "PollType" ADD VALUE 'RATING';
ALTER TYPE "PollType" ADD VALUE 'YES_NO_MAYBE';
ALTER TYPE "PollType" ADD VALUE 'OPEN';

-- AlterTable
ALTER TABLE "ballot_selections" ADD COLUMN     "rank" INTEGER,
ADD COLUMN     "score" INTEGER,
ADD COLUMN     "text_value" TEXT;

-- AlterTable
ALTER TABLE "poll_options" ADD COLUMN     "value" JSONB;

-- AlterTable
ALTER TABLE "polls" ADD COLUMN     "scale_max" INTEGER NOT NULL DEFAULT 5;

-- CreateTable
CREATE TABLE "templates" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT,
    "name" VARCHAR(120) NOT NULL,
    "type" "PollType" NOT NULL,
    "payload" JSONB NOT NULL,
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "templates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "templates_owner_id_idx" ON "templates"("owner_id");

-- AddForeignKey
ALTER TABLE "templates" ADD CONSTRAINT "templates_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

