// Connection settings shared by every environment (dev, e2e, staging, production).
//
// The pg driver adapter sends DateTime values as text without a zone, so Postgres reads them
// in the session TimeZone. A server or container set to Asia/Jakarta/Bangkok would shift
// every timestamp by 7 h. The session is pinned to UTC here; migration `db_timezone_utc`
// also sets the database default (covers psql, pg_dump, cron scripts). Display in WIB is
// done in the app (src/lib/time/wib.ts), never by the database zone.
export const PG_SESSION_OPTIONS = '-c TimeZone=UTC';

export function pgAdapterConfig(connectionString: string) {
  return { connectionString, options: PG_SESSION_OPTIONS };
}
