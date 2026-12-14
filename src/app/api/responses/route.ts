import { log } from '@/lib/observability/log';
import { reportError } from '@/lib/observability/sentry';
// POST /api/responses — see src/lib/responses/submit.ts. Errors are logged by name only:
// no body, answers, IP or user agent ever reach the log.
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/db';
import { fingerprintSecret } from '@/lib/responses/fingerprint';
import { createRateLimiter, submitLimitPerHour } from '@/lib/responses/rateLimit';
import { handleSubmit, type SubmitDeps } from '@/lib/responses/submit';
import { getSettings } from '@/lib/settings';

const limiter = createRateLimiter(submitLimitPerHour(), 60 * 60 * 1000);

const deps: SubmitDeps = {
  settings: getSettings,
  limiter,
  secret: () => fingerprintSecret(),
  now: () => new Date(),
  insert: (row, meta) =>
    prisma.$transaction(async (tx) => {
      // createMany + skipDuplicates = INSERT … ON CONFLICT DO NOTHING (idempotent submissionId).
      const { count } = await tx.response.createMany({
        data: [
          {
            ...row,
            // Validated by responseSchema: plain JSON (numbers, strings, arrays).
            answers: row.answers as Prisma.InputJsonObject,
            optionOrder: row.optionOrder ?? Prisma.DbNull,
          },
        ],
        skipDuplicates: true,
      });
      if (count === 0) return false;
      await tx.responseMeta.create({ data: { responseId: row.id, ...meta } });
      return true;
    }),
};

export async function POST(request: Request) {
  try {
    return await handleSubmit(request, deps);
  } catch (err) {
    log.error('request failed', {
      route: '/api/responses',
      method: 'POST',
      errorName: err instanceof Error ? err.name : 'unknown',
    });
    void reportError(err, '/api/responses');
    return Response.json({ error: 'server' }, { status: 500 });
  }
}
