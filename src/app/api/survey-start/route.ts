// POST /api/survey-start: anonymous "started filling" counter, sent once when the respondent
// continues with consent = Ya. See src/lib/counters/handler.ts.
import { prisma } from '@/lib/db';
import { handleCounter } from '@/lib/counters/handler';
import { createRateLimiter, submitLimitPerHour } from '@/lib/responses/rateLimit';

const limiter = createRateLimiter(submitLimitPerHour(), 60 * 60 * 1000);

export function POST(request: Request) {
  return handleCounter(request, {
    limiter,
    now: Date.now,
    insert: (mode) => prisma.surveyStart.create({ data: { mode } }),
  });
}
