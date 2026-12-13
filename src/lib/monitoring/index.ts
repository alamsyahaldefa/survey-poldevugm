// Loads monitoring data (R-22). Server only. Never touches ResponseMeta (IP/UA).
import 'server-only';
import { prisma } from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';
import type { MonitoringFilter } from './filter';
import { computeMonitoring, type MonitoringRow } from './stats';

const asCode = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null);

export async function loadMonitoring(filter: MonitoringFilter, now = new Date()) {
  const where: Prisma.ResponseWhereInput = {
    ...(filter.mode === 'ALL' ? {} : { mode: filter.mode }),
    ...(filter.excluded === 'exclude' ? { excluded: false } : {}),
  };
  const [responses, declined, population, settings] = await Promise.all([
    prisma.response.findMany({
      where,
      select: { submittedAt: true, durationSec: true, answers: true, mode: true },
    }),
    prisma.consentDecline.count({ where: filter.mode === 'ALL' ? {} : { mode: filter.mode } }),
    prisma.unitPopulation.findMany({ orderBy: { d9Code: 'asc' } }),
    prisma.surveySettings.findUnique({
      where: { id: 1 },
      select: { totalPopulation: true, smallCellThreshold: true },
    }),
  ]);
  const rows: MonitoringRow[] = responses.map((r) => {
    const a = (r.answers ?? {}) as Record<string, unknown>;
    return {
      submittedAt: r.submittedAt,
      durationSec: r.durationSec,
      d8: asCode(a.D8),
      d9: asCode(a.D9),
    };
  });
  return {
    stats: computeMonitoring({
      rows,
      mode: filter.mode,
      officialCount: responses.filter((r) => r.mode === 'OFFICIAL').length,
      declined,
      now,
      population,
      totalPopulation: settings?.totalPopulation ?? 746,
    }),
    smallCellThreshold: settings?.smallCellThreshold ?? 10,
    populationUploaded: population.length > 0,
  };
}
