// Pure OCAI helpers for the respondent UI (R-09). Empty is never 0: an empty box removes
// the answer, and nothing here ever fills a value in.
import { OCAI_LETTERS, ocaiKey, type OcaiColumn } from '@/lib/instrument';
import type { ErrorCode } from '@/lib/validation';
import type { Answers } from './machine';

/**
 * Text typed into an OCAI box → stored answer.
 * '' → undefined (answer removed, NOT 0); digits only → number; anything else
 * (decimal, negative, letters) stays a string so the shared schema rejects it.
 */
export function parseOcaiInput(raw: string): number | string | undefined {
  const s = raw.trim();
  if (s === '') return undefined;
  if (/^\d+$/.test(s)) return Number(s);
  return s;
}

/** Sum of the filled, numeric cells of one column; empty cells are not counted as 0. */
export function columnTotal(
  answers: Answers,
  aspect: number,
  column: OcaiColumn,
): { total: number; filled: number } {
  let total = 0;
  let filled = 0;
  for (const l of OCAI_LETTERS) {
    const v = answers[ocaiKey(aspect, l, column)];
    if (typeof v === 'number' && Number.isFinite(v)) {
      total += v;
      filled += 1;
    }
  }
  return { total, filled };
}

/**
 * ArrowUp/ArrowDown on a box: ±1 within 0–100. Only an existing whole number moves; an
 * empty or invalid box stays as it is (no auto-fill). Returns undefined for "no change".
 */
export function stepOcaiValue(value: unknown, delta: 1 | -1): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value)) return undefined;
  const next = Math.min(100, Math.max(0, value + delta));
  return next === value ? undefined : next;
}

export type TotalState = 'ok' | 'under' | 'over';

export function totalStatus(total: number): { state: TotalState; diff: number } {
  if (total === 100) return { state: 'ok', diff: 0 };
  return total < 100 ? { state: 'under', diff: 100 - total } : { state: 'over', diff: total - 100 };
}

/** Error key for a whole column (sum ≠ 100), e.g. OCAI_1_CUR. Not an answer key. */
export function ocaiSumKey(aspect: number, column: OcaiColumn): string {
  return `OCAI_${aspect}_${column}`;
}

/**
 * Schema issues for one OCAI step → field errors.
 * - A non-empty string fails the number check as 'ocaiEmpty'; for the respondent it is
 *   really "not a whole number 0–100", so it becomes 'ocaiInteger'.
 * - 'ocaiSum' is reported by the schema on the column's D cell; here it moves to the
 *   column key (`ocaiSumKey`) so it is listed once and shown at the column total.
 */
export function ocaiErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
  answers: Answers,
): Record<string, ErrorCode> {
  const out: Record<string, ErrorCode> = {};
  for (const issue of issues) {
    let key = String(issue.path[0] ?? '');
    let code = issue.message as ErrorCode;
    if (code === 'ocaiSum') {
      const m = /^OCAI_(\d)[A-D]_(CUR|PREF)$/.exec(key);
      if (m) key = ocaiSumKey(Number(m[1]), m[2] as OcaiColumn);
    } else if (code === 'ocaiEmpty') {
      const v = answers[key];
      if (typeof v === 'string' && v.trim() !== '') code = 'ocaiInteger';
    }
    if (key && !(key in out)) out[key] = code;
  }
  return out;
}
