// Response list for admins (R-24): pure part. Flags are computed when read (arch §9), so
// thresholds can change without a migration. The loader is in ./loadList.ts.
import 'server-only';
import { dupFlags, flagSpeed, flagStraight } from '@/lib/scoring/flags';
import { parseVersion, type InstrumentVersion } from '@/lib/instrument/versions';
import type { Answers } from '@/lib/scoring/ocai';

export const PAGE_SIZE = 25;
export const FLAG_KEYS = ['DUP', 'SPEED', 'STRAIGHT'] as const;
export type FlagKey = (typeof FLAG_KEYS)[number];
export type ListMode = 'OFFICIAL' | 'PILOT' | 'ALL';
export type ListShow = 'all' | 'flagged' | 'excluded' | FlagKey;

export interface ListFilter {
  mode: ListMode;
  version: InstrumentVersion;
  show: ListShow;
  page: number;
}

export interface SourceRow {
  id: string;
  mode: 'OFFICIAL' | 'PILOT';
  instrumentVersion: string;
  submittedAt: Date;
  durationSec: number;
  excluded: boolean;
  excludedReason: string | null;
  dupFingerprint: string;
  answers: Answers;
}

/** What the page may render: no fingerprint, no answers, no IP/UA. */
export interface ListRow {
  id: string;
  mode: 'OFFICIAL' | 'PILOT';
  submittedAt: Date;
  durationSec: number;
  excluded: boolean;
  excludedReason: string | null;
  flags: FlagKey[];
}

export interface ResponseList {
  rows: ListRow[];
  total: number;
  page: number;
  pages: number;
  counts: { all: number; flagged: number; excluded: number } & Record<FlagKey, number>;
}

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const SHOWS: ListShow[] = ['all', 'flagged', 'excluded', ...FLAG_KEYS];

export function parseListFilter(params: Params): ListFilter {
  const m = one(params.mode);
  const s = one(params.show) as ListShow | undefined;
  const p = Number(one(params.page));
  return {
    mode: m === 'OFFICIAL' || m === 'PILOT' ? m : 'ALL',
    version: parseVersion(params.version),
    show: s && SHOWS.includes(s) ? s : 'all',
    page: Number.isInteger(p) && p >= 1 ? p : 1,
  };
}

/**
 * Pure: flags for every row, then mode/show filter, newest first, one page.
 * DUP is computed over all rows given (all modes and versions), since a duplicate may cross
 * filters. Only rows of the chosen instrument version are listed.
 */
export function buildResponseList(
  source: SourceRow[],
  filter: ListFilter,
  speedFlagSeconds: number,
  pageSize = PAGE_SIZE,
): ResponseList {
  const dup = dupFlags(source);
  const all: ListRow[] = source
    .filter((r) => r.instrumentVersion === filter.version)
    .map((r) => {
      const flags: FlagKey[] = [];
      if (dup.has(r.id)) flags.push('DUP');
      if (flagSpeed(r.durationSec, speedFlagSeconds)) flags.push('SPEED');
      if (flagStraight(r.answers, filter.version)) flags.push('STRAIGHT');
      return {
        id: r.id,
        mode: r.mode,
        submittedAt: r.submittedAt,
        durationSec: r.durationSec,
        excluded: r.excluded,
        excludedReason: r.excludedReason,
        flags,
      };
    });
  const inMode = all.filter((r) => filter.mode === 'ALL' || r.mode === filter.mode);
  const counts = {
    all: inMode.length,
    flagged: inMode.filter((r) => r.flags.length > 0).length,
    excluded: inMode.filter((r) => r.excluded).length,
    DUP: inMode.filter((r) => r.flags.includes('DUP')).length,
    SPEED: inMode.filter((r) => r.flags.includes('SPEED')).length,
    STRAIGHT: inMode.filter((r) => r.flags.includes('STRAIGHT')).length,
  };
  const shown = inMode
    .filter((r) =>
      filter.show === 'all'
        ? true
        : filter.show === 'flagged'
          ? r.flags.length > 0
          : filter.show === 'excluded'
            ? r.excluded
            : r.flags.includes(filter.show),
    )
    .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime() || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const page = Math.min(filter.page, pages);
  return {
    rows: shown.slice((page - 1) * pageSize, page * pageSize),
    total: shown.length,
    page,
    pages,
    counts,
  };
}
