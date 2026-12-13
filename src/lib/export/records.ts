// One export row per response (R-25, PRD §7.2). Pure apart from server-only imports.
// IP and user agent are not part of the input type, so they cannot reach a column.
import 'server-only';
import { DEMO_KEYS, matrixRowKeys, multiItems, ocaiKeys, TIME_PAGE_COUNT } from '@/lib/instrument';
import { dupFlags, flagSpeed, flagStraight, ocaiSame } from '@/lib/scoring/flags';
import { responseScores, type Answers } from '@/lib/scoring/ocai';
import { OCAI_TYPES } from '@/lib/scoring/types';
import { wibIso } from '@/lib/time/wib';
import { exportColumns } from './columns';

export type Cell = string | number | null;
export type ExportMode = 'official' | 'pilot' | 'all';
export type ExportExcluded = 'include' | 'exclude';

export interface ExportSource {
  id: string;
  mode: 'OFFICIAL' | 'PILOT';
  instrumentVersion: string;
  submittedAt: Date;
  durationSec: number;
  pageTimes: Record<string, unknown>;
  answers: Answers;
  excluded: boolean;
  excludedReason: string | null;
  dupFingerprint: string;
}

export interface ExportTable {
  columns: string[];
  rows: Cell[][];
}

/** Scores are rounded to 4 decimals only here, at export time (project rules "Skor OCAI"). */
const round4 = (v: number) => Math.round(v * 10_000) / 10_000;
const int = (v: unknown): Cell => (typeof v === 'number' && Number.isInteger(v) ? v : null);
const text = (v: unknown): Cell => (typeof v === 'string' ? v : null);

export function exportTable(
  source: ExportSource[],
  filter: { mode: ExportMode; excluded: ExportExcluded },
  speedFlagSeconds: number,
): ExportTable {
  const includePilot = filter.mode !== 'official';
  const columns = exportColumns({ includePilot });
  // DUP looks at every stored response (a duplicate may sit outside the filter).
  const dup = dupFlags(source);
  const picked = source
    .filter((r) => filter.mode === 'all' || r.mode === filter.mode.toUpperCase())
    .filter((r) => filter.excluded === 'include' || !r.excluded)
    .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime() || a.id.localeCompare(b.id));

  const rows = picked.map((r) => {
    const a = r.answers;
    const rec: Record<string, Cell> = {
      ID: r.id,
      MODE: r.mode,
      VERSION: r.instrumentVersion,
      WAKTU: wibIso(r.submittedAt),
      DURASI_DETIK: r.durationSec,
    };
    for (const k of [...DEMO_KEYS, 'D9', ...matrixRowKeys, 'A7', ...ocaiKeys]) rec[k] = int(a[k]);
    for (const m of multiItems) {
      const sel = Array.isArray(a[m.key]) ? [...(a[m.key] as number[])].sort((x, y) => x - y) : [];
      rec[m.key] = sel.join('|');
      for (const o of m.options) rec[`${m.key}_OPT_${o.code}`] = sel.includes(o.code) ? 1 : 0;
      rec[`${m.key}_OTHER`] = text(a[`${m.key}_OTHER`]) ?? '';
    }
    const scores = responseScores(a);
    for (const t of OCAI_TYPES) {
      rec[`${t}_CUR`] = round4(scores.CUR[t]);
      rec[`${t}_PREF`] = round4(scores.PREF[t]);
      rec[`${t}_GAP`] = round4(scores.GAP[t]);
    }
    for (let i = 0; i < TIME_PAGE_COUNT; i++) rec[`TIME_PAGE_${i}`] = int(r.pageTimes[String(i)]);
    rec.FLAG_DUP = dup.has(r.id) ? 1 : 0;
    rec.FLAG_SPEED = flagSpeed(r.durationSec, speedFlagSeconds) ? 1 : 0;
    rec.FLAG_STRAIGHT = flagStraight(a) ? 1 : 0;
    rec.OCAI_SAME = ocaiSame(a);
    rec.EXCLUDED = r.excluded ? 1 : 0;
    rec.EXCLUDED_REASON = r.excludedReason ?? '';
    if (includePilot) {
      for (const k of ['FV1', 'FV2', 'FV3']) rec[k] = int(a[k]);
      rec.FV_NOTE = r.mode === 'PILOT' ? (text(a.FV_NOTE) ?? '') : null;
    }
    return columns.map((c) => rec[c] ?? null);
  });
  return { columns, rows };
}
