-- CreateEnum
CREATE TYPE "ModerationMode" AS ENUM ('LOG', 'ALERT', 'PUNISH');

-- CreateEnum
CREATE TYPE "OffenseCategory" AS ENUM ('PROFANITY', 'INSULT', 'HATE', 'THREAT', 'SEXUAL', 'DRUGS');

-- CreateEnum
CREATE TYPE "PunishmentAction" AS ENUM ('ALERT', 'VOICE_MUTE', 'VOICE_DISCONNECT', 'TIMEOUT', 'KICK', 'TEMP_BAN', 'BAN');

-- CreateEnum
CREATE TYPE "PunishmentStatus" AS ENUM ('PENDING', 'APPLIED', 'FAILED', 'REVERTING', 'REVERTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PunishmentFailure" AS ENUM ('NOT_IN_SERVER', 'NOT_IN_VOICE', 'MISSING_PERMISSION', 'ROLE_TOO_HIGH', 'ALREADY_PUNISHED', 'NOT_DELIVERED', 'BOT_OFFLINE', 'DISCORD_ERROR');

-- AlterTable
ALTER TABLE "flagged_messages" ADD COLUMN     "category" "OffenseCategory",
ADD COLUMN     "false_positive" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "offense_number" INTEGER;

-- AlterTable
ALTER TABLE "servers" ADD COLUMN     "bot_permissions" TEXT,
ADD COLUMN     "roles" JSONB NOT NULL DEFAULT '[]';

-- CreateTable
CREATE TABLE "moderation_rules" (
    "server_id" TEXT NOT NULL,
    "mode" "ModerationMode" NOT NULL DEFAULT 'LOG',
    "steps" JSONB NOT NULL DEFAULT '[]',
    "categories" "OffenseCategory"[],
    "exempt_role_ids" TEXT[],
    "reset_after_days" INTEGER,
    "count_since" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notify_in_call" BOOLEAN NOT NULL DEFAULT true,
    "notify_in_dm" BOOLEAN NOT NULL DEFAULT true,
    "log_channel_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "moderation_rules_pkey" PRIMARY KEY ("server_id")
);

-- CreateTable
CREATE TABLE "punishments" (
    "id" TEXT NOT NULL,
    "flagged_message_id" TEXT NOT NULL,
    "action" "PunishmentAction" NOT NULL,
    "duration_seconds" INTEGER,
    "automatic" BOOLEAN NOT NULL,
    "status" "PunishmentStatus" NOT NULL DEFAULT 'PENDING',
    "failure" "PunishmentFailure",
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "ended_at" TIMESTAMP(3),

    CONSTRAINT "punishments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "punishments_flagged_message_id_idx" ON "punishments"("flagged_message_id");

-- CreateIndex
CREATE INDEX "punishments_status_idx" ON "punishments"("status");

-- CreateIndex
CREATE INDEX "flagged_messages_server_id_discord_user_id_created_at_idx" ON "flagged_messages"("server_id", "discord_user_id", "created_at");

-- AddForeignKey
ALTER TABLE "moderation_rules" ADD CONSTRAINT "moderation_rules_server_id_fkey" FOREIGN KEY ("server_id") REFERENCES "servers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "punishments" ADD CONSTRAINT "punishments_flagged_message_id_fkey" FOREIGN KEY ("flagged_message_id") REFERENCES "flagged_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
