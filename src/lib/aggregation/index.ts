// Loads results (R-23). Server only. Reads answers only: never ResponseMeta (IP/UA).
import 'server-only';
import { prisma } from '@/lib/db';
import type { Answers } from '@/lib/scoring/ocai';
import { applyDemoFilter, type ResultsFilter } from './filter';
import { computeResults } from './results';

export async function loadResults(filter: ResultsFilter) {
  const [rows, settings] = await Promise.all([
    prisma.response.findMany({
      where: {
        excluded: false,
        instrumentVersion: filter.version,
        ...(filter.mode === 'ALL' ? {} : { mode: filter.mode }),
      },
      select: { answers: true },
    }),
    prisma.surveySettings.findUnique({ where: { id: 1 }, select: { smallCellThreshold: true } }),
  ]);
  const answers = applyDemoFilter(
    rows.map((r) => (r.answers ?? {}) as Answers),
    filter.demo,
  );
  return computeResults(answers, settings?.smallCellThreshold ?? 10, filter.version);
}
