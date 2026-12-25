-- AlterTable
ALTER TABLE "polls" ADD COLUMN "require_sign_in" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "ballots" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "ballots" ADD COLUMN "voter_token_hash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ballots_poll_id_voter_token_hash_key" ON "ballots"("poll_id", "voter_token_hash");
