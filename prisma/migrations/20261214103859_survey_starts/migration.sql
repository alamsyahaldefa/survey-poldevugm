-- CreateTable
CREATE TABLE "survey_starts" (
    "id" SERIAL NOT NULL,
    "mode" "Mode" NOT NULL,
    "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survey_starts_pkey" PRIMARY KEY ("id")
);
