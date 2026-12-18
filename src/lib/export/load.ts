// Loads export data (R-25). Server only. Selects from `responses` only: never ResponseMeta,
// so IP and user agent cannot be exported.
import 'server-only';
import { prisma } from '@/lib/db';
import type { InstrumentVersion } from '@/lib/instrument/versions';
import type { Answers } from '@/lib/scoring/ocai';
import { exportTable, type ExportExcluded, type ExportMode } from './records';

export async function loadExportTable(filter: {
  mode: ExportMode;
  excluded: ExportExcluded;
  version: InstrumentVersion;
}) {
  const [rows, settings] = await Promise.all([
    prisma.response.findMany({
      where: { instrumentVersion: filter.version },
      select: {
        id: true,
        mode: true,
        instrumentVersion: true,
        submittedAt: true,
        durationSec: true,
        pageTimes: true,
        answers: true,
        excluded: true,
        excludedReason: true,
        dupFingerprint: true,
      },
    }),
    prisma.surveySettings.findUnique({ where: { id: 1 }, select: { speedFlagSeconds: true } }),
  ]);
  return exportTable(
    rows.map((r) => ({
      ...r,
      answers: (r.answers ?? {}) as Answers,
      pageTimes: (r.pageTimes ?? {}) as Record<string, unknown>,
    })),
    filter,
    settings?.speedFlagSeconds ?? 300,
  );
}
