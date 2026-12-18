// Loads pilot data (mode = PILOT, excluded responses left out, one instrument version).
// Server only; never ResponseMeta. Consent declines and starts carry no version, so those two
// counters cover every version (noted on the page).
import 'server-only';
import { prisma } from '@/lib/db';
import type { InstrumentVersion } from '@/lib/instrument/versions';
import type { Answers } from '@/lib/scoring/ocai';
import type { PilotCounts, PilotRow } from './stats';

export async function loadPilot(version: InstrumentVersion): Promise<{
  rows: PilotRow[];
  counts: PilotCounts;
  threshold: number;
}> {
  const [rows, declines, starts, completed, settings] = await Promise.all([
    prisma.response.findMany({
      where: { mode: 'PILOT', excluded: false, instrumentVersion: version },
      select: { id: true, submittedAt: true, durationSec: true, pageTimes: true, answers: true },
      orderBy: { submittedAt: 'asc' },
    }),
    prisma.consentDecline.count({ where: { mode: 'PILOT' } }),
    prisma.surveyStart.count({ where: { mode: 'PILOT' } }),
    prisma.response.count({ where: { mode: 'PILOT', instrumentVersion: version } }),
    prisma.surveySettings.findUnique({ where: { id: 1 }, select: { smallCellThreshold: true } }),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      answers: (r.answers ?? {}) as Answers,
      pageTimes: (r.pageTimes ?? {}) as Record<string, unknown>,
    })),
    counts: { declines, starts, completed },
    threshold: settings?.smallCellThreshold ?? 10,
  };
}
