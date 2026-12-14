// Loads pilot data (mode = PILOT, excluded responses left out). Server only; never ResponseMeta.
import 'server-only';
import { prisma } from '@/lib/db';
import type { Answers } from '@/lib/scoring/ocai';
import type { PilotRow } from './stats';

export async function loadPilot(): Promise<{
  rows: PilotRow[];
  declines: number;
  threshold: number;
}> {
  const [rows, declines, settings] = await Promise.all([
    prisma.response.findMany({
      where: { mode: 'PILOT', excluded: false },
      select: { id: true, submittedAt: true, durationSec: true, answers: true },
      orderBy: { submittedAt: 'asc' },
    }),
    prisma.consentDecline.count({ where: { mode: 'PILOT' } }),
    prisma.surveySettings.findUnique({ where: { id: 1 }, select: { smallCellThreshold: true } }),
  ]);
  return {
    rows: rows.map((r) => ({ ...r, answers: (r.answers ?? {}) as Answers })),
    declines,
    threshold: settings?.smallCellThreshold ?? 10,
  };
}
