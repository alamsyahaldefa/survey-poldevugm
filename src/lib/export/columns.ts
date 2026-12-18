import 'server-only';
import { DEMO_KEYS, matrixRowKeys, multiItems, TIME_PAGE_COUNT } from '@/lib/instrument';
import { OCAI_VERSIONS, type InstrumentVersion, type OcaiRole } from '@/lib/instrument/versions';
import { OCAI_TYPES, type OcaiType } from '@/lib/scoring/types';

export interface ScoreColumn {
  column: string;
  type: OcaiType;
  part: OcaiRole | 'GAP';
  /** V5 relative profile (0–100) instead of the absolute score. */
  rel: boolean;
}

/**
 * Score columns per version (PRD §7.2). V4: Clan_CUR, Clan_PREF, Clan_GAP, …
 * V5: Clan_EKS, Clan_EXP, Clan_GAP, Clan_EKS_REL, Clan_EXP_REL, Clan_GAP_REL, …
 */
export function scoreColumns(version: InstrumentVersion): ScoreColumn[] {
  const def = OCAI_VERSIONS[version];
  const parts = ['CUR', 'PREF', 'GAP'] as const;
  const name = (p: (typeof parts)[number]) => (p === 'GAP' ? 'GAP' : def.suffix[p]);
  return OCAI_TYPES.flatMap((type) => [
    ...parts.map((part) => ({ column: `${type}_${name(part)}`, type, part, rel: false })),
    ...(def.relative
      ? parts.map((part) => ({ column: `${type}_${name(part)}_REL`, type, part, rel: true }))
      : []),
  ]);
}

/**
 * How a column is written. `int` and `decimal` are numbers (XLSX number cells; CSV with a
 * dot as decimal separator); `text` is free text (formula-injection guard in CSV).
 */
export type ColumnKind = 'int' | 'decimal' | 'text';

/** Export column order (PRD §7.2). Built from the instrument, never listed by hand. */
export function exportColumns(options: {
  includePilot: boolean;
  version: InstrumentVersion;
}): string[] {
  return [
    'ID',
    'MODE',
    'VERSION',
    'WAKTU',
    'DURASI_DETIK',
    ...DEMO_KEYS,
    'D9',
    ...matrixRowKeys,
    'A7',
    ...multiItems.flatMap((m) => [
      m.key,
      ...m.options.map((o) => `${m.key}_OPT_${o.code}`),
      `${m.key}_OTHER`,
    ]),
    ...OCAI_VERSIONS[options.version].keys,
    ...scoreColumns(options.version).map((c) => c.column),
    ...Array.from({ length: TIME_PAGE_COUNT }, (_, i) => `TIME_PAGE_${i}`),
    'FLAG_DUP',
    'FLAG_SPEED',
    'FLAG_STRAIGHT',
    'OCAI_SAME',
    'EXCLUDED',
    'EXCLUDED_REASON',
    ...(options.includePilot ? ['FV1', 'FV2', 'FV3', 'FV_NOTE'] : []),
  ];
}

const TEXT = new Set(['ID', 'MODE', 'VERSION', 'WAKTU', 'EXCLUDED_REASON', 'FV_NOTE']);
const SCORE = new RegExp(`^(${OCAI_TYPES.join('|')})_(CUR|PREF|EKS|EXP|GAP)(_REL)?$`);
const MULTI = new Set<string>(multiItems.map((m) => m.key));

export function columnKind(column: string): ColumnKind {
  if (TEXT.has(column) || MULTI.has(column) || column.endsWith('_OTHER')) return 'text';
  if (SCORE.test(column)) return 'decimal';
  return 'int';
}
