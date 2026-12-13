// Shared by scripts/e2e-server.mjs and tests/e2e: the e2e database URL.
// DATABASE_URL_TEST if set, else DATABASE_URL with the database renamed to
// survei_kementrans_test. Refuses any database whose name does not end in _test.
import 'dotenv/config';

export const TEST_DB = 'survei_kementrans_test';

export function e2eDatabaseUrl() {
  let url = process.env.DATABASE_URL_TEST;
  if (!url) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (.env)');
    const u = new URL(process.env.DATABASE_URL);
    u.pathname = `/${TEST_DB}`;
    url = u.toString();
  }
  const name = new URL(url).pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing e2e database "${name}": name must end with _test`);
  }
  return url;
}
