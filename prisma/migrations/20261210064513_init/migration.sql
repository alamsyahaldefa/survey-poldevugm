-- CreateEnum
CREATE TYPE "Mode" AS ENUM ('OFFICIAL', 'PILOT');

-- CreateTable
CREATE TABLE "survey_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "isOpen" BOOLEAN NOT NULL DEFAULT false,
    "openAt" TIMESTAMPTZ,
    "closeAt" TIMESTAMPTZ,
    "pilotEnabled" BOOLEAN NOT NULL DEFAULT false,
    "randomizeA8A10" BOOLEAN NOT NULL DEFAULT false,
    "smallCellThreshold" INTEGER NOT NULL DEFAULT 10,
    "speedFlagSeconds" INTEGER NOT NULL DEFAULT 300,
    "totalPopulation" INTEGER NOT NULL DEFAULT 746,
    "instrumentVersion" TEXT NOT NULL DEFAULT 'V4',
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "survey_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responses" (
    "id" UUID NOT NULL,
    "mode" "Mode" NOT NULL,
    "instrumentVersion" TEXT NOT NULL,
    "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationSec" INTEGER NOT NULL,
    "pageTimes" JSONB NOT NULL,
    "answers" JSONB NOT NULL,
    "optionOrder" JSONB,
    "excluded" BOOLEAN NOT NULL DEFAULT false,
    "excludedReason" TEXT,
    "dupFingerprint" TEXT NOT NULL,

    CONSTRAINT "responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "response_meta" (
    "responseId" UUID NOT NULL,
    "ipAddress" INET,
    "userAgent" TEXT,

    CONSTRAINT "response_meta_pkey" PRIMARY KEY ("responseId")
);

-- CreateTable
CREATE TABLE "consent_declines" (
    "id" SERIAL NOT NULL,
    "mode" "Mode" NOT NULL,
    "declinedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_declines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_population" (
    "d8Code" INTEGER NOT NULL,
    "d9Code" TEXT NOT NULL,
    "population" INTEGER NOT NULL,

    CONSTRAINT "unit_population_pkey" PRIMARY KEY ("d8Code","d9Code")
);

-- CreateTable
CREATE TABLE "admin_users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMPTZ,

    CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_sessions" (
    "id" TEXT NOT NULL,
    "adminId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" SERIAL NOT NULL,
    "adminId" INTEGER,
    "action" TEXT NOT NULL,
    "detail" JSONB NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "responses_mode_excluded_idx" ON "responses"("mode", "excluded");

-- CreateIndex
CREATE INDEX "responses_submittedAt_idx" ON "responses"("submittedAt");

-- CreateIndex
CREATE INDEX "responses_dupFingerprint_idx" ON "responses"("dupFingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "admin_users_email_key" ON "admin_users"("email");

-- CreateIndex
CREATE INDEX "admin_sessions_expiresAt_idx" ON "admin_sessions"("expiresAt");

-- CreateIndex
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

-- AddForeignKey
ALTER TABLE "response_meta" ADD CONSTRAINT "response_meta_responseId_fkey" FOREIGN KEY ("responseId") REFERENCES "responses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
