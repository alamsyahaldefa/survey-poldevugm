// Pure OCAI V5 helpers for the respondent UI (R-09). An unrated slider has no answer:
// nothing here ever fills in a value (never 5, never the middle of the track).
import { OCAI_COLUMNS, OCAI_LETTERS, ocaiAspects, ocaiKey, ocaiScale } from '@/lib/instrument';
import type { ErrorCode } from '@/lib/validation';
import type { Answers } from './machine';

const MIN = ocaiScale.min;
const MAX = ocaiScale.max;

export function isRated(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= MIN && v <= MAX;
}

/** Answer keys of one aspect in visual order: A EKS, A EXP, B EKS, … */
export function aspectKeys(aspect: number): string[] {
  return OCAI_LETTERS.flatMap((l) => OCAI_COLUMNS.map((c) => ocaiKey(aspect, l, c)));
}

/** Rated sliders of one aspect (0–8). */
export function aspectFilled(answers: Answers, aspect: number): number {
  return aspectKeys(aspect).filter((k) => isRated(answers[k])).length;
}

/** Rated sliders over all six aspects (0–48). */
export function totalFilled(answers: Answers): number {
  return ocaiAspects.reduce((n, a) => n + aspectFilled(answers, a.number), 0);
}

/**
 * Keyboard on a slider → new value, or undefined for "not a slider key".
 * From unrated: End = 10, every other slider key = 1 (never starts from the middle).
 * Rated: arrows ±1, PageUp/PageDown ±2, Home/End = 1/10, clamped to 1–10.
 */
export function sliderKey(value: unknown, key: string): number | undefined {
  const keys = [
    'ArrowUp',
    'ArrowRight',
    'ArrowDown',
    'ArrowLeft',
    'PageUp',
    'PageDown',
    'Home',
    'End',
  ];
  if (!keys.includes(key)) return undefined;
  if (!isRated(value)) return key === 'End' ? MAX : MIN;
  const delta: Record<string, number> = {
    ArrowUp: 1,
    ArrowRight: 1,
    ArrowDown: -1,
    ArrowLeft: -1,
    PageUp: 2,
    PageDown: -2,
  };
  if (key === 'Home') return MIN;
  if (key === 'End') return MAX;
  return Math.min(MAX, Math.max(MIN, value + delta[key]));
}

/** Pointer x on the track → value 1–10 (nearest step). */
export function valueAt(x: number, left: number, width: number): number {
  if (width <= 0) return MIN;
  const ratio = Math.min(1, Math.max(0, (x - left) / width));
  return Math.round(MIN + ratio * (MAX - MIN));
}

/** Movement that makes a touch a scroll, not a tap (px). */
export const TAP_SLOP = 8;

/**
 * A pointer gesture on the track counts as a rating only when it is a tap (moved less than
 * TAP_SLOP) or a mostly horizontal drag. A vertical move is a page scroll: no value.
 */
export function isRatingGesture(dx: number, dy: number): boolean {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < TAP_SLOP && ay < TAP_SLOP) return true;
  return ax > ay;
}

/**
 * Schema issues for one OCAI step → field errors. A value that is present but not a whole
 * number 1–10 is reported as 'ocaiInteger'; a missing one as 'ocaiEmpty'.
 */
export function ocaiErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
  answers: Answers,
): Record<string, ErrorCode> {
  const out: Record<string, ErrorCode> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? '');
    let code = issue.message as ErrorCode;
    if (code === 'ocaiEmpty' && answers[key] !== undefined && answers[key] !== null) {
      code = 'ocaiInteger';
    }
    if (key && !(key in out)) out[key] = code;
  }
  return out;
}
