// POST /api/responses (R-12, arch §5.1, §7, §10). Dependencies are injected so the handler
// is tested without a database. Order: rate limit → honeypot → instrument version → Zod →
// survey status → insert.
import { INSTRUMENT_VERSION, TIME_PAGE_COUNT } from '@/lib/instrument';
import { surveyStatus, type StatusSettings } from '@/lib/settings/status';
import { responseSchema, type ResponsePayload } from '@/lib/validation';
import { clientIp, dupFingerprint } from './fingerprint';
import type { RateLimiter } from './rateLimit';

export interface NewResponse {
  id: string;
  mode: ResponsePayload['mode'];
  instrumentVersion: string;
  durationSec: number;
  pageTimes: Record<string, number>;
  answers: Record<string, unknown>;
  optionOrder: ResponsePayload['optionOrder'];
  dupFingerprint: string;
}

export interface SubmitDeps {
  settings: () => Promise<StatusSettings>;
  /** INSERT … ON CONFLICT (id) DO NOTHING; meta only for a new row. true = new row. */
  insert: (
    row: NewResponse,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) => Promise<boolean>;
  limiter: RateLimiter;
  secret: () => string;
  now: () => Date;
}

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });

/** Server-side duration: Σ TIME_PAGE_0..13 (incl. the summary page). Client values are ignored. */
export function durationSec(pageTimes: Record<string, number>): number {
  let sum = 0;
  for (let i = 0; i < TIME_PAGE_COUNT; i++) sum += pageTimes[String(i)] ?? 0;
  return sum;
}

export async function handleSubmit(request: Request, deps: SubmitDeps): Promise<Response> {
  const ip = clientIp(request.headers);
  const now = deps.now();
  if (!deps.limiter.hit(ip ?? 'unknown', now.getTime())) {
    return json(429, { error: 'rate_limited' }, { 'retry-after': '3600' });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(422, { error: 'invalid' });
  }

  // Honeypot filled: answer like a success so bots learn nothing; store nothing.
  if (body && typeof body === 'object' && 'website' in body) {
    const w = (body as { website: unknown }).website;
    if (typeof w === 'string' && w !== '') return json(201, { status: 'created' });
  }

  // A payload for another instrument version (e.g. a V4 tab left open after V5 went live) is
  // a conflict, not a malformed body: 409 so the client can say the questionnaire changed.
  if (body && typeof body === 'object' && 'instrumentVersion' in body) {
    const v = (body as { instrumentVersion: unknown }).instrumentVersion;
    if (typeof v === 'string' && v !== INSTRUMENT_VERSION) {
      return json(409, { error: 'version_mismatch', expected: INSTRUMENT_VERSION });
    }
  }

  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) {
    // Paths only, never values (answers must not leak into responses or logs).
    const fields = [...new Set(parsed.error.issues.map((i) => i.path.join('.')))].slice(0, 20);
    return json(422, { error: 'invalid', fields });
  }
  const p = parsed.data;

  if (surveyStatus(await deps.settings(), p.mode, now) !== 'open') {
    return json(409, { error: 'closed' });
  }

  const userAgent = request.headers.get('user-agent')?.slice(0, 512) ?? null;
  const created = await deps.insert(
    {
      id: p.submissionId,
      mode: p.mode,
      instrumentVersion: p.instrumentVersion,
      durationSec: durationSec(p.pageTimes),
      pageTimes: p.pageTimes,
      answers: p.answers,
      optionOrder: p.optionOrder,
      dupFingerprint: dupFingerprint(deps.secret(), ip, userAgent),
    },
    { ipAddress: ip, userAgent },
  );
  return created ? json(201, { status: 'created' }) : json(200, { status: 'duplicate' });
}
