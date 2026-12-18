// Instrument loader (arch §4). The single entry point to questionnaire content and the
// codes derived from it. Option codes are 1-based positions in the questionnaire JSON, never
// display positions (arch §6.2, ADR 9). Active instrument: V5 (parts I–III identical to V4;
// OCAI rated 1–10 per statement). V4 OCAI definitions for older data: ./versions.ts.
import raw from '../../../content/kuesioner_v5.json';

export const INSTRUMENT_VERSION = raw.version;

export const content = raw;

// ---------- Bagian II: profil ----------

export const DEMO_KEYS = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'] as const;
export type DemoKey = (typeof DEMO_KEYS)[number];

export interface SingleChoiceItem {
  key: string;
  title: string;
  prompt?: string;
  options: { code: number; label: string }[];
}

function toOptions(labels: readonly string[]) {
  return labels.map((label, i) => ({ code: i + 1, label }));
}

export const demoItems: SingleChoiceItem[] = DEMO_KEYS.map((key) => ({
  key,
  title: raw.qs[key].title,
  options: toOptions(raw.qs[key].options),
}));

/**
 * D9 code = D8 × 100 + unit position, e.g. 105 = D8 1, unit 5 (arch §6.2).
 * Integer on purpose: decimal codes like 1.10 turn into 1.1 in Excel.
 */
export function d9Code(d8: number, unitIndex1: number): number {
  if (unitIndex1 < 1 || unitIndex1 > 99) throw new Error('D9 unit index must be 1–99');
  return d8 * 100 + unitIndex1;
}

export interface D9Option {
  code: number;
  d8: number;
  label: string;
}

/** D8 code → its D9 units. */
export const d9ByD8: ReadonlyMap<number, D9Option[]> = new Map(
  raw.org.map((units, i) => {
    const d8 = i + 1;
    return [d8, units.map((label, j) => ({ code: d9Code(d8, j + 1), d8, label }))];
  }),
);

export const allD9Codes: readonly number[] = [...d9ByD8.values()].flat().map((o) => o.code);

export function isD9OfD8(d8: number, d9: number): boolean {
  return d9ByD8.get(d8)?.some((o) => o.code === d9) ?? false;
}

// ---------- Bagian III: diagnosis ----------

export const MATRIX_KEYS = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'] as const;
export type MatrixKey = (typeof MATRIX_KEYS)[number];

export interface MatrixItem {
  key: MatrixKey;
  title: string;
  prompt: string;
  scale: { code: number; label: string }[];
  rows: { key: string; label: string }[];
}

export const matrices: MatrixItem[] = MATRIX_KEYS.map((key) => {
  const m = raw.matrices[key];
  return {
    key,
    title: m.title,
    prompt: m.prompt,
    scale: toOptions(m.options),
    rows: m.rows.map((label, i) => ({ key: `${key}_${i + 1}`, label })),
  };
});

export const matrixRowKeys: readonly string[] = matrices.flatMap((m) => m.rows.map((r) => r.key));

export const a7Item: SingleChoiceItem = {
  key: 'A7',
  title: raw.qs.A7.title,
  prompt: raw.qs.A7.prompt,
  options: toOptions(raw.qs.A7.options),
};

export const MULTI_KEYS = ['A8', 'A9', 'A10'] as const;
export type MultiKey = (typeof MULTI_KEYS)[number];

export interface MultiItem {
  key: MultiKey;
  title: string;
  prompt: string;
  instruction: string;
  maxSelect: number;
  options: { code: number; label: string }[];
  /** "Tidak ada … (pilihan tunggal)" — must be selected alone. */
  exclusiveCode: number;
  /** "Lainnya:" — requires free text. */
  otherCode: number;
}

const EXCLUSIVE_MARK = '(pilihan tunggal)';
const OTHER_LABEL = 'Lainnya:';

export const multiItems: MultiItem[] = MULTI_KEYS.map((key) => {
  const q = raw.qs[key];
  const exclusive = q.options.filter((o) => o.endsWith(EXCLUSIVE_MARK));
  const other = q.options.filter((o) => o === OTHER_LABEL);
  if (exclusive.length !== 1 || other.length !== 1) {
    throw new Error(`${key}: expected exactly one exclusive and one "Lainnya" option`);
  }
  return {
    key,
    title: q.title,
    prompt: q.prompt,
    instruction: q.instruction,
    maxSelect: q.maxSelect,
    options: toOptions(q.options),
    exclusiveCode: q.options.indexOf(exclusive[0]) + 1,
    otherCode: q.options.indexOf(OTHER_LABEL) + 1,
  };
});

export const OTHER_MAX_LENGTH = 300;

// ---------- Bagian IV: OCAI ----------

export const OCAI_LETTERS = ['A', 'B', 'C', 'D'] as const;
/** V5 columns: EKS = Kondisi Eksisting, EXP = Ekspektasi. */
export const OCAI_COLUMNS = ['EKS', 'EXP'] as const;
export type OcaiColumn = (typeof OCAI_COLUMNS)[number];

export interface OcaiAspect {
  /** 1–6 */
  number: number;
  title: string;
  statements: { letter: (typeof OCAI_LETTERS)[number]; code: string; text: string }[];
}

export const ocaiAspects: OcaiAspect[] = raw.dims.map((dim, i) => {
  if (dim.items.length !== OCAI_LETTERS.length) throw new Error(`OCAI aspect ${i + 1}: 4 items`);
  return {
    number: i + 1,
    title: dim.title,
    statements: dim.items.map((text, j) => ({
      letter: OCAI_LETTERS[j],
      code: `${i + 1}${OCAI_LETTERS[j]}`,
      text,
    })),
  };
});

/** e.g. OCAI_1A_EKS. `column` is a version suffix (V5 EKS/EXP, V4 CUR/PREF). */
export function ocaiKey(aspect: number, letter: string, column: string): string {
  return `OCAI_${aspect}${letter}_${column}`;
}

/** All 48 OCAI answer keys of the active version, aspect-major, then A–D, then EKS/EXP. */
export const ocaiKeys: readonly string[] = ocaiAspects.flatMap((a) =>
  OCAI_LETTERS.flatMap((l) => OCAI_COLUMNS.map((c) => ocaiKey(a.number, l, c))),
);

/** Column texts shown to respondents: label, note in brackets, guiding question. */
export const ocaiColumnText: Record<OcaiColumn, { label: string; note: string; question: string }> =
  raw.ocaiColumns;

export const ocaiColumnLabels: Record<OcaiColumn, string> = {
  EKS: raw.ocaiColumns.EKS.label,
  EXP: raw.ocaiColumns.EXP.label,
};

/** Rating scale 1–10; nothing is pre-selected. */
export const ocaiScale = raw.ocaiScale;

// ---------- Pilot ----------

export const FV_KEYS = ['FV1', 'FV2', 'FV3'] as const;

export const fvItems: SingleChoiceItem[] = FV_KEYS.map((key) => ({
  key,
  title: raw.pilot.qs[key].title,
  options: toOptions(raw.pilot.qs[key].options),
}));

// ---------- Steps (PRD §5.1, arch §5.2) ----------

export type StepKind = 'intro' | 'demo' | 'diag' | 'ocaiIntro' | 'ocai' | 'fv' | 'review';

export interface Step {
  kind: StepKind;
  /** Index into TIME_PAGE_n; ocaiIntro shares 7, fv has none. */
  timePage: number | null;
  /** Diagnosis: item keys on this page; OCAI: aspect number. */
  items?: readonly string[];
  aspect?: number;
  /** Section heading index into content.sections (0–3). */
  section: number;
}

const DIAG_PAGES: readonly (readonly string[])[] = [
  ['A1', 'A2'],
  ['A3', 'A4'],
  ['A5', 'A6'],
  ['A7', 'A8'],
  ['A9', 'A10'],
];

export function buildSteps(mode: 'OFFICIAL' | 'PILOT'): Step[] {
  return [
    { kind: 'intro', timePage: 0, section: 0 },
    { kind: 'demo', timePage: 1, section: 1 },
    ...DIAG_PAGES.map((items, i) => ({
      kind: 'diag' as const,
      timePage: 2 + i,
      items,
      section: 2,
    })),
    { kind: 'ocaiIntro', timePage: 7, section: 3 },
    ...ocaiAspects.map((a) => ({
      kind: 'ocai' as const,
      timePage: 6 + a.number,
      aspect: a.number,
      section: 3,
    })),
    ...(mode === 'PILOT' ? [{ kind: 'fv' as const, timePage: null, section: 3 }] : []),
    { kind: 'review', timePage: 13, section: 3 },
  ];
}

export const TIME_PAGE_COUNT = 14;
