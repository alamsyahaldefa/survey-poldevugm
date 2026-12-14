// Light load test (todo Minggu 4): ~300 valid submissions spread over 10 minutes against
// STAGING, plus a few repeated submissionIds to confirm idempotency under load.
//
//   npm run load:test -- --url https://staging.example --count 300 --minutes 10
//
// Options: --mode PILOT|OFFICIAL (default PILOT: kept out of official results),
//          --dupes <n> (default 10: resend n earlier ids; expect 200 not 201),
//          --concurrency <n> (default 20: cap on requests in flight).
//
// Before running on staging:
//  - survey open (and pilot enabled for --mode PILOT);
//  - RATE_LIMIT_SUBMIT_PER_HOUR raised for the run (e.g. 1000): every request comes from
//    this one IP, and the default 60/hour answers 429 after 60. Restore it afterwards.
// Refuses the production host. No dependencies: Node's fetch.
import { randomUUID } from 'node:crypto';
import { MATRIX_KEYS, content } from '../src/lib/instrument';
import { validAnswers } from '../tests/unit/fixtures';

const PRODUCTION_HOSTS = ['survey-poldevugm.com', 'www.survey-poldevugm.com'];

function arg(name: string, fallback?: string) {
  const i = process.argv.indexOf(`--${name}`);
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  if (v === undefined && fallback === undefined) throw new Error(`--${name} is required`);
  return v ?? fallback!;
}

const base = new URL(arg('url'));
if (PRODUCTION_HOSTS.includes(base.hostname)) {
  console.error(`Refusing to load-test production (${base.hostname}). Use staging.`);
  process.exit(2);
}
const count = Number(arg('count', '300'));
const minutes = Number(arg('minutes', '10'));
const mode = arg('mode', 'PILOT') as 'PILOT' | 'OFFICIAL';
const dupes = Number(arg('dupes', '10'));
const concurrency = Number(arg('concurrency', '20'));

const pick = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

/** Valid payload with a little variety in the profile and scales. */
function payload(submissionId: string) {
  const answers = validAnswers(mode);
  answers.D1 = pick([1, 2]);
  answers.D2 = pick([1, 2, 3, 4]);
  answers.A7 = pick([1, 2, 3, 4, 5]);
  for (const m of MATRIX_KEYS) {
    const points = content.matrices[m].options.length; // scales differ per matrix
    for (const k of Object.keys(answers))
      if (k.startsWith(`${m}_`)) answers[k] = 1 + Math.floor(Math.random() * points);
  }
  return {
    submissionId,
    mode,
    instrumentVersion: 'V4',
    answers,
    pageTimes: Object.fromEntries(
      Array.from({ length: 14 }, (_, i) => [String(i), 20 + Math.floor(Math.random() * 60)]),
    ),
    optionOrder: null,
    website: '',
  };
}

interface Result {
  status: number;
  ms: number;
  dup: boolean;
}
const results: Result[] = [];
let inFlight = 0;
let shown422 = false;

async function send(id: string, dup: boolean) {
  while (inFlight >= concurrency) await new Promise((r) => setTimeout(r, 20));
  inFlight++;
  const t0 = performance.now();
  let status = 0;
  try {
    const res = await fetch(new URL('/api/responses', base), {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: base.origin },
      body: JSON.stringify(payload(id)),
      signal: AbortSignal.timeout(30_000),
    });
    status = res.status;
    const text = await res.text();
    if (status === 422 && !shown422) {
      shown422 = true;
      console.error(`  first 422: ${text.slice(0, 300)}`);
    }
  } catch {
    status = 0; // network error / timeout
  } finally {
    inFlight--;
  }
  results.push({ status, ms: performance.now() - t0, dup });
}

function pct(xs: number[], p: number) {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
}

async function main() {
  const spacing = (minutes * 60_000) / count;
  console.log(
    `${count} submits to ${base.origin} over ${minutes} min (every ~${(spacing / 1000).toFixed(1)} s, jitter ±50%), mode ${mode}, ${dupes} duplicates`,
  );
  const ids: string[] = [];
  const jobs: Promise<void>[] = [];
  const dupAt = new Set(
    Array.from({ length: dupes }, () => Math.floor(count / 2 + Math.random() * (count / 2))),
  );
  const start = Date.now();
  for (let i = 0; i < count; i++) {
    const due = start + i * spacing + (Math.random() - 0.5) * spacing;
    const wait = due - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const id = randomUUID();
    ids.push(id);
    jobs.push(send(id, false));
    if (dupAt.has(i)) jobs.push(send(pick(ids.slice(0, -1)), true));
    if ((i + 1) % 50 === 0) console.log(`  sent ${i + 1}/${count}`);
  }
  await Promise.all(jobs);

  const byStatus = new Map<string, number>();
  for (const r of results) {
    const k = `${r.dup ? 'dup ' : ''}${r.status || 'network-error'}`;
    byStatus.set(k, (byStatus.get(k) ?? 0) + 1);
  }
  const ms = results.map((r) => r.ms);
  console.log('\nStatus:', Object.fromEntries([...byStatus].sort()));
  console.log(
    `Latency ms: p50 ${pct(ms, 50).toFixed(0)} · p95 ${pct(ms, 95).toFixed(0)} · max ${Math.max(...ms).toFixed(0)}`,
  );
  console.log(`Duration: ${((Date.now() - start) / 1000).toFixed(0)} s`);

  const fresh = results.filter((r) => !r.dup);
  const dup = results.filter((r) => r.dup);
  const problems: string[] = [];
  if (fresh.some((r) => r.status === 429))
    problems.push('429: raise RATE_LIMIT_SUBMIT_PER_HOUR on staging for the run');
  if (fresh.some((r) => r.status !== 201)) problems.push('some new submissions were not 201');
  if (dup.some((r) => r.status !== 200 && r.status !== 201))
    problems.push('some duplicates were not accepted idempotently');
  if (pct(ms, 95) > 2000) problems.push('p95 latency above 2 s');
  if (problems.length) {
    console.error('\nFAIL:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log(
    `\nOK. Expect ${count} new rows (mode ${mode}); duplicates must not add rows: check the admin monitoring page.`,
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
