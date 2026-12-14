// Anonymous counters: POST /api/consent-decline and POST /api/survey-start. Body { mode } only;
// nothing about the visitor is stored or logged. The IP is used only in memory, for the same
// loose per-IP rate limit as POST /api/responses (arch §10), so a bot cannot inflate the counts.
// Over the limit → 429 and nothing is stored; the respondent's flow does not depend on it.
import { z } from 'zod';
import { clientIp } from '@/lib/responses/fingerprint';
import type { RateLimiter } from '@/lib/responses/rateLimit';

const bodySchema = z.strictObject({ mode: z.enum(['OFFICIAL', 'PILOT']) });

export interface CounterDeps {
  limiter: RateLimiter;
  now: () => number;
  insert: (mode: 'OFFICIAL' | 'PILOT') => Promise<unknown>;
}

export async function handleCounter(request: Request, deps: CounterDeps): Promise<Response> {
  const ip = clientIp(request.headers);
  if (!deps.limiter.hit(ip ?? 'unknown', deps.now())) {
    return new Response(null, { status: 429, headers: { 'retry-after': '3600' } });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(null, { status: 422 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 422 });
  await deps.insert(parsed.data.mode);
  return new Response(null, { status: 204 });
}
