-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('PENDING', 'SENT', 'SKIPPED');

-- AlterTable
ALTER TABLE "polls" ADD COLUMN     "collection_id" TEXT,
ADD COLUMN     "group_decision" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "collections" (
    "id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "color" VARCHAR(20) NOT NULL DEFAULT '#6366f1',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "poll_decisions" (
    "id" TEXT NOT NULL,
    "poll_id" TEXT NOT NULL,
    "winner_option_id" TEXT,
    "method" VARCHAR(40) NOT NULL,
    "announcement" TEXT NOT NULL,
    "decided_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "poll_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reminders" (
    "id" TEXT NOT NULL,
    "poll_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "nudge" INTEGER NOT NULL,
    "scheduled_at" TIMESTAMP(3) NOT NULL,
    "sent_at" TIMESTAMP(3),
    "status" "ReminderStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurring_polls" (
    "id" TEXT NOT NULL,
    "source_poll_id" TEXT NOT NULL,
    "rrule" VARCHAR(200) NOT NULL,
    "next_run_at" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "last_poll_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recurring_polls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "poll_id" TEXT,
    "actor_id" TEXT,
    "action" VARCHAR(80) NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "collections_owner_id_idx" ON "collections"("owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "poll_decisions_poll_id_key" ON "poll_decisions"("poll_id");

-- CreateIndex
CREATE INDEX "poll_decisions_decided_at_idx" ON "poll_decisions"("decided_at");

-- CreateIndex
CREATE INDEX "reminders_status_scheduled_at_idx" ON "reminders"("status", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "reminders_poll_id_member_id_nudge_key" ON "reminders"("poll_id", "member_id", "nudge");

-- CreateIndex
CREATE INDEX "recurring_polls_active_next_run_at_idx" ON "recurring_polls"("active", "next_run_at");

-- CreateIndex
CREATE INDEX "audit_log_poll_id_created_at_idx" ON "audit_log"("poll_id", "created_at");

-- CreateIndex
CREATE INDEX "polls_creator_id_collection_id_idx" ON "polls"("creator_id", "collection_id");

-- AddForeignKey
ALTER TABLE "polls" ADD CONSTRAINT "polls_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "collections" ADD CONSTRAINT "collections_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "poll_decisions" ADD CONSTRAINT "poll_decisions_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "poll_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_polls" ADD CONSTRAINT "recurring_polls_source_poll_id_fkey" FOREIGN KEY ("source_poll_id") REFERENCES "polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

