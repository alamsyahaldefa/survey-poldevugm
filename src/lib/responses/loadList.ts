// Loads the response list (R-24). Server only. IP and user agent are never read: the query
// selects from `responses` only, never `meta` (ResponseMeta).
import 'server-only';
import { prisma } from '@/lib/db';
import type { Answers } from '@/lib/scoring/ocai';
import { buildResponseList, type ListFilter, type ResponseList } from './list';

export async function loadResponseList(filter: ListFilter): Promise<ResponseList> {
  const [rows, settings] = await Promise.all([
    prisma.response.findMany({
      select: {
        id: true,
        mode: true,
        instrumentVersion: true,
        submittedAt: true,
        durationSec: true,
        excluded: true,
        excludedReason: true,
        dupFingerprint: true,
        answers: true,
      },
    }),
    prisma.surveySettings.findUnique({ where: { id: 1 }, select: { speedFlagSeconds: true } }),
  ]);
  return buildResponseList(
    rows.map((r) => ({ ...r, answers: (r.answers ?? {}) as Answers })),
    filter,
    settings?.speedFlagSeconds ?? 300,
  );
}
