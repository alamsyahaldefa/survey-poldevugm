// POST /api/consent-decline (arch §7, R-01): anonymous counter, see src/lib/counters/handler.ts.
import { prisma } from '@/lib/db';
import { handleCounter } from '@/lib/counters/handler';
import { createRateLimiter, submitLimitPerHour } from '@/lib/responses/rateLimit';

const limiter = createRateLimiter(submitLimitPerHour(), 60 * 60 * 1000);

export function POST(request: Request) {
  return handleCounter(request, {
    limiter,
    now: Date.now,
    insert: (mode) => prisma.consentDecline.create({ data: { mode } }),
  });
}
