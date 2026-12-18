-- Instrument V5 (OCAI rated 1–10). Settings row only: stored responses keep their own
-- instrumentVersion and are not changed.
ALTER TABLE "survey_settings" ALTER COLUMN "instrumentVersion" SET DEFAULT 'V5';
UPDATE "survey_settings" SET "instrumentVersion" = 'V5' WHERE "instrumentVersion" = 'V4';
