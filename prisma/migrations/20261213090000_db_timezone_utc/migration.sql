-- Database default TimeZone = UTC (second layer; the app also pins it per session,
-- src/lib/db/config.ts). Applies to new connections: psql, pg_dump, cron scripts.
DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC');
END
$$;
