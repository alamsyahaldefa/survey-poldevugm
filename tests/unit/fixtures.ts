// Shared valid answers / payload (same values as validation.test.ts).
import { matrixRowKeys } from '@/lib/instrument';
import type { Mode } from '@/lib/validation';

type Row = [number, number, number, number]; // A B C D

/**
 * OCAI V5 fixture = the prototype's sample data ("Isi data contoh" in
 * docs/reference/Simulasi_Modified_OCAI_Kementrans_Slider_1-10 (2).html), aspects 1–6.
 */
export const SAMPLE_EKS: Row[] = [
  [7, 5, 6, 8],
  [6, 5, 7, 8],
  [7, 5, 6, 7],
  [7, 4, 6, 8],
  [6, 5, 7, 8],
  [6, 5, 7, 8],
];
export const SAMPLE_EXP: Row[] = [
  [8, 8, 8, 7],
  [8, 8, 8, 8],
  [9, 8, 8, 8],
  [8, 8, 8, 7],
  [8, 9, 9, 8],
  [8, 9, 9, 8],
];

/** Writes OCAI rows into answers with the given column suffixes (V5 EKS/EXP, V4 CUR/PREF). */
export function setOcai(
  a: Record<string, unknown>,
  first: Row[],
  second: Row[],
  suffix: [string, string] = ['EKS', 'EXP'],
): Record<string, unknown> {
  first.forEach((row, i) =>
    row.forEach((v, j) => (a[`OCAI_${i + 1}${'ABCD'[j]}_${suffix[0]}`] = v)),
  );
  second.forEach((row, i) =>
    row.forEach((v, j) => (a[`OCAI_${i + 1}${'ABCD'[j]}_${suffix[1]}`] = v)),
  );
  return a;
}

const V4_CUR = { A: 40, B: 10, C: 20, D: 30 };
const V4_PREF = { A: 25, B: 25, C: 30, D: 20 };

export function validAnswers(mode: Mode = 'OFFICIAL'): Record<string, unknown> {
  const a: Record<string, unknown> = {
    D1: 2,
    D2: 3,
    D3: 3,
    D4: 1,
    D5: 6,
    D6: 1,
    D7: 4,
    D8: 1,
    D9: 105,
    A7: 4,
    A8: [1, 4, 12],
    A8_OTHER: 'Rapat koordinasi mingguan',
    A9: [13],
    A10: [2, 5, 9],
  };
  for (const k of matrixRowKeys) a[k] = 3;
  setOcai(a, SAMPLE_EKS, SAMPLE_EXP);
  if (mode === 'PILOT') Object.assign(a, { FV1: 4, FV2: 3, FV3: 3, FV_NOTE: '' });
  return a;
}

/** A stored V4 response (archive): CUR 40/10/20/30, PREF 25/25/30/20 on every aspect. */
export function validAnswersV4(mode: Mode = 'OFFICIAL'): Record<string, unknown> {
  const a = validAnswers(mode);
  for (const k of Object.keys(a)) if (k.startsWith('OCAI_')) delete a[k];
  for (let n = 1; n <= 6; n++) {
    for (const l of ['A', 'B', 'C', 'D'] as const) {
      a[`OCAI_${n}${l}_CUR`] = V4_CUR[l];
      a[`OCAI_${n}${l}_PREF`] = V4_PREF[l];
    }
  }
  return a;
}

export function validPayload(mode: Mode = 'OFFICIAL') {
  return {
    submissionId: '3f1c2a8e-9b7d-4c1e-8f2a-6d5e4c3b2a10',
    mode,
    instrumentVersion: 'V5',
    answers: validAnswers(mode),
    pageTimes: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(i), 30])),
    optionOrder: null,
    website: '',
  } as Record<string, unknown>;
}
