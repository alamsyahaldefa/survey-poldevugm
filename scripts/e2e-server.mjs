// Playwright webServer: prepares the e2e database, then starts Next on it.
// The e2e suite never touches the dev database (survei_kementrans).
//
// URL rules: scripts/e2e-db-url.mjs. The DB is created if missing (the app role has
// CREATEDB), migrated (`prisma migrate deploy`), emptied of respondent data and seeded on
// every run, so no test depends on rows left by an earlier run.
import { spawn, spawnSync } from 'node:child_process';
import pg from 'pg';
import { hash } from '@node-rs/argon2';
import { e2eDatabaseUrl } from './e2e-db-url.mjs';

const port = process.argv[2] ?? '3100';
const url = e2eDatabaseUrl();
const dbName = new URL(url).pathname.slice(1);

// Create the database if it does not exist (connect to the maintenance DB).
const admin = new URL(url);
admin.pathname = '/postgres';
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
if (!rowCount) await client.query(`CREATE DATABASE "${dbName}"`);
await client.end();

// Loose limits for the run: every test shares 127.0.0.1 (rate limits are unit-tested).
const env = { RATE_LIMIT_SUBMIT_PER_HOUR: '5000', ...process.env, DATABASE_URL: url };
function npx(...args) {
  const r = spawnSync('npx', args, { env, stdio: 'inherit', shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

npx('prisma', 'migrate', 'deploy');

// Data tables only; settings/admin tables are left to the seed. Guarded by the _test name check.
const DATA_TABLES = [
  'response_meta',
  'responses',
  'consent_declines',
  'survey_starts',
  'admin_sessions',
  'audit_log',
];
const db = new pg.Client({ connectionString: url });
await db.connect();
await db.query(`TRUNCATE ${DATA_TABLES.join(', ')} RESTART IDENTITY CASCADE`);
await db.end();
console.log(`[e2e] emptied ${DATA_TABLES.join(', ')} in ${dbName}`);

npx('prisma', 'db', 'seed');

// The seed creates a closed survey; e2e needs it open (official + pilot), with no schedule.
const settings = new pg.Client({ connectionString: url });
await settings.connect();
await settings.query(
  'UPDATE survey_settings SET "isOpen" = true, "openAt" = NULL, "closeAt" = NULL, "pilotEnabled" = true WHERE id = 1',
);
// Test-only admin account (tests/e2e/admin.ts). Throwaway credentials for the _test DB.
const adminHash = await hash('e2e-admin-password-123', { algorithm: 2 });
await settings.query(
  `INSERT INTO admin_users (email, "passwordHash") VALUES ($1, $2)
   ON CONFLICT (email) DO UPDATE SET "passwordHash" = EXCLUDED."passwordHash"`,
  ['e2e-admin@example.test', adminHash],
);
await settings.end();

console.log(`[e2e] database ${dbName} ready; starting Next on :${port}`);
const next = spawn('npx', ['next', 'dev', '-p', port], { env, stdio: 'inherit', shell: true });
next.on('exit', (code) => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => next.kill(sig));
