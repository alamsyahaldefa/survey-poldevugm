// Summary rules from the V4 analysis notes ("Catatan internal — desain analisis"), also
// PRD R-23. Bagian III is reported per item/row only: no composite index, and negatively
// worded rows are shown as answered (never reverse-scored).
import type { MatrixKey } from '@/lib/instrument';

export interface SummaryGroup {
  label: string;
  codes: readonly number[];
}

const POS_NEU_NEG: SummaryGroup[] = [
  { label: 'Positif (4–5)', codes: [4, 5] },
  { label: 'Netral (3)', codes: [3] },
  { label: 'Negatif (1–2)', codes: [1, 2] },
];
const OFTEN: SummaryGroup[] = [{ label: 'Sering/sangat sering (4–5)', codes: [4, 5] }];

export const MATRIX_SUMMARY: Record<MatrixKey, SummaryGroup[]> = {
  A1: [{ label: 'Memahami/sangat memahami (4–5)', codes: [4, 5] }],
  A2: [{ label: 'Cukup memahami/memahami dengan baik (3–4)', codes: [3, 4] }],
  A3: POS_NEU_NEG,
  A4: OFTEN,
  A5: OFTEN,
  A6: POS_NEU_NEG,
};

export const A7_SUMMARY: SummaryGroup[] = [
  { label: 'Menghambat (1–2)', codes: [1, 2] },
  { label: 'Netral (3)', codes: [3] },
  { label: 'Mendukung (4–5)', codes: [4, 5] },
];

/** Negatively worded rows (project rules): flagged in the UI, values never reversed. */
export const NEGATIVE_ROWS: ReadonlySet<string> = new Set(['A4_5', 'A5_3', 'A5_4', 'A5_5']);
