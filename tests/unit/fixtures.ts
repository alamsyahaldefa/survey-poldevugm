// Shared valid answers / payload (same values as validation.test.ts).
import { matrixRowKeys } from '@/lib/instrument';
import type { Mode } from '@/lib/validation';

const CUR = { A: 40, B: 10, C: 20, D: 30 };
const PREF = { A: 25, B: 25, C: 30, D: 20 };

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
  for (let n = 1; n <= 6; n++) {
    for (const l of ['A', 'B', 'C', 'D'] as const) {
      a[`OCAI_${n}${l}_CUR`] = CUR[l];
      a[`OCAI_${n}${l}_PREF`] = PREF[l];
    }
  }
  if (mode === 'PILOT') Object.assign(a, { FV1: 4, FV2: 3, FV3: 3, FV_NOTE: '' });
  return a;
}

export function validPayload(mode: Mode = 'OFFICIAL') {
  return {
    submissionId: '3f1c2a8e-9b7d-4c1e-8f2a-6d5e4c3b2a10',
    mode,
    instrumentVersion: 'V4',
    answers: validAnswers(mode),
    pageTimes: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [String(i), 30])),
    optionOrder: null,
    website: '',
  } as Record<string, unknown>;
}
