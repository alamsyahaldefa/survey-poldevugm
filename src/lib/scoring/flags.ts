// Quality flags (arch §9, R-24). Computed when read, never stored, so thresholds can change.
import 'server-only';
import { DEMO_KEYS, matrices, ocaiAspects, OCAI_LETTERS, ocaiKey } from '@/lib/instrument';
import { OCAI_VERSIONS, type InstrumentVersion } from '@/lib/instrument/versions';
import type { Answers } from './ocai';

const DUP_WINDOW_MS = 24 * 60 * 60 * 1000;
const STRAIGHT_MIN_MATRICES = 4;
const DEMO_FOR_DUP = [...DEMO_KEYS, 'D9'] as const;

/** FLAG_SPEED: durationSec < speedFlagSeconds. */
export function flagSpeed(durationSec: number, speedFlagSeconds: number): boolean {
  return durationSec < speedFlagSeconds;
}

/** Number of A1–A6 matrices whose rows all carry the same value. */
export function straightMatrices(answers: Answers): number {
  return matrices.filter((m) => {
    const values = m.rows.map((r) => answers[r.key]);
    return values.every((v) => v !== undefined && v === values[0]);
  }).length;
}

/** V5: all 48 OCAI ratings carry the same value. */
export function straightOcai(answers: Answers, version: InstrumentVersion): boolean {
  if (version !== 'V5') return false; // V4 allocations sum to 100: not meaningful there
  const values = OCAI_VERSIONS.V5.keys.map((k) => answers[k]);
  return values.every((v) => v !== undefined && v === values[0]);
}

/**
 * FLAG_STRAIGHT: same value on every row in ≥ 4 of the 6 matrices, or (V5) the same rating
 * on all 48 OCAI sliders.
 */
export function flagStraight(answers: Answers, version: InstrumentVersion = 'V5'): boolean {
  return straightMatrices(answers) >= STRAIGHT_MIN_MATRICES || straightOcai(answers, version);
}

/** OCAI_SAME: aspects (0–6) whose four CUR-role and PREF-role values are identical. */
export function ocaiSame(answers: Answers, version: InstrumentVersion = 'V5'): number {
  const { suffix } = OCAI_VERSIONS[version];
  return ocaiAspects.filter((a) =>
    OCAI_LETTERS.every(
      (l) =>
        answers[ocaiKey(a.number, l, suffix.CUR)] === answers[ocaiKey(a.number, l, suffix.PREF)],
    ),
  ).length;
}

export interface DupInput {
  id: string;
  dupFingerprint: string;
  submittedAt: Date;
  answers: Answers;
}

/**
 * FLAG_DUP: another response with the same fingerprint (HMAC of IP + UA) and identical
 * D1–D9 within 24 hours. Returns the ids of every response in such a pair.
 */
export function dupFlags(rows: DupInput[]): Set<string> {
  const groups = new Map<string, DupInput[]>();
  for (const r of rows) {
    const key = `${r.dupFingerprint}|${DEMO_FOR_DUP.map((k) => String(r.answers[k])).join(',')}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const out = new Set<string>();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].submittedAt.getTime() - sorted[i - 1].submittedAt.getTime() <= DUP_WINDOW_MS) {
        out.add(sorted[i].id);
        out.add(sorted[i - 1].id);
      }
    }
  }
  return out;
}
