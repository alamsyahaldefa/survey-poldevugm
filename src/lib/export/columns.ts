import 'server-only';
import { DEMO_KEYS, matrixRowKeys, multiItems, ocaiKeys, TIME_PAGE_COUNT } from '@/lib/instrument';
import { OCAI_TYPES } from '@/lib/scoring/types';

/**
 * How a column is written. `int` and `decimal` are numbers (XLSX number cells; CSV with a
 * dot as decimal separator); `text` is free text (formula-injection guard in CSV).
 */
export type ColumnKind = 'int' | 'decimal' | 'text';

/** Export column order (PRD §7.2). Built from the instrument, never listed by hand. */
export function exportColumns(options: { includePilot: boolean }): string[] {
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
    ...ocaiKeys,
    ...OCAI_TYPES.flatMap((t) => [`${t}_CUR`, `${t}_PREF`, `${t}_GAP`]),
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
const SCORE = new RegExp(`^(${OCAI_TYPES.join('|')})_(CUR|PREF|GAP)$`);
const MULTI = new Set<string>(multiItems.map((m) => m.key));

export function columnKind(column: string): ColumnKind {
  if (TEXT.has(column) || MULTI.has(column) || column.endsWith('_OTHER')) return 'text';
  if (SCORE.test(column)) return 'decimal';
  return 'int';
}
