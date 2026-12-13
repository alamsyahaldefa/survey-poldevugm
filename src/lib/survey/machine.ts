// Client step state machine (arch §5.2) and per-step active time (R-14).
// Pure: every action that touches time carries `now` (ms), so this is unit-testable.
import { buildSteps, type Step } from '@/lib/instrument';
import type { ErrorCode, Mode } from '@/lib/validation';
import type { OptionOrder } from './optionOrder';

export type Answers = Record<string, unknown>;

/** Consent codes = 1-based position in content.consentOptions. */
export const CONSENT_YES = 1;
export const CONSENT_NO = 2;

export type Phase = 'FILLING' | 'DECLINED' | 'DONE' | 'STOPPED';

export interface SurveyState {
  mode: Mode;
  steps: Step[];
  step: number;
  phase: Phase;
  /** Not part of answers and never exported (user decision 2026-12-08). */
  consent: number | null;
  answers: Answers;
  /** Field key → first error code; shown only after a failed "Lanjutkan". */
  errors: Record<string, ErrorCode>;
  /** Accumulated active milliseconds per TIME_PAGE index. */
  pageTimesMs: Record<number, number>;
  /** Start of the current running interval; null while paused (tab hidden). */
  runningSince: number | null;
  /** A8–A10 display order when randomised (R-08); null = V4 order. */
  optionOrder: OptionOrder | null;
}

export type Action =
  | { type: 'answer'; key: string; value: unknown }
  | { type: 'unset'; key: string }
  | { type: 'fieldError'; key: string; code: ErrorCode }
  | { type: 'consent'; value: number }
  | { type: 'errors'; errors: Record<string, ErrorCode> }
  | { type: 'goto'; step: number; now: number }
  | { type: 'decline'; now: number }
  | { type: 'done'; now: number }
  | { type: 'pause'; now: number }
  | { type: 'resume'; now: number }
  | {
      type: 'restore';
      /** Read from the draft; anything but "Ya" is ignored (no way past step 0 without consent). */
      consent: number;
      step: number;
      answers: Answers;
      /** Whole seconds per TIME_PAGE (draft format, arch §5.3). */
      pageTimes: Record<string, number>;
      optionOrder: OptionOrder | null;
      now: number;
    }
  | { type: 'stop'; now: number }
  | { type: 'optionOrder'; order: OptionOrder };

/** `now = null` starts paused; dispatch `resume` once mounted in the browser. */
export function initialState(mode: Mode, now: number | null): SurveyState {
  return {
    mode,
    steps: buildSteps(mode),
    step: 0,
    phase: 'FILLING',
    consent: null,
    answers: {},
    errors: {},
    pageTimesMs: {},
    runningSince: now,
    optionOrder: null,
  };
}

/** Close the running interval and add it to the current step's TIME_PAGE. */
function settle(s: SurveyState, now: number): SurveyState {
  if (s.runningSince === null) return s;
  const page = s.steps[s.step].timePage;
  const elapsed = Math.max(0, now - s.runningSince);
  if (page === null) return { ...s, runningSince: null };
  return {
    ...s,
    runningSince: null,
    pageTimesMs: { ...s.pageTimesMs, [page]: (s.pageTimesMs[page] ?? 0) + elapsed },
  };
}

function withoutKey<T extends object>(obj: T, key: string): T {
  if (!(key in obj)) return obj;
  const copy = { ...obj } as Record<string, unknown>;
  delete copy[key];
  return copy as T;
}

export function reducer(s: SurveyState, a: Action): SurveyState {
  switch (a.type) {
    case 'answer': {
      let answers: Answers = { ...s.answers, [a.key]: a.value };
      let errors = withoutKey(s.errors, a.key);
      // R-05: D9 belongs to D8; changing D8 empties D9.
      if (a.key === 'D8' && s.answers.D8 !== a.value) {
        answers = withoutKey(answers, 'D9');
        errors = withoutKey(errors, 'D9');
      }
      return { ...s, answers, errors };
    }
    case 'unset':
      return { ...s, answers: withoutKey(s.answers, a.key), errors: withoutKey(s.errors, a.key) };
    case 'fieldError':
      return { ...s, errors: { ...s.errors, [a.key]: a.code } };
    case 'consent':
      return { ...s, consent: a.value, errors: withoutKey(s.errors, 'consent') };
    case 'errors':
      return { ...s, errors: a.errors };
    case 'goto': {
      if (a.step < 0 || a.step >= s.steps.length || a.step === s.step) return s;
      const settled = settle(s, a.now);
      return { ...settled, step: a.step, errors: {}, runningSince: a.now };
    }
    case 'decline':
      // Nothing is kept: answers dropped, only the anonymous counter is sent (R-01).
      return { ...settle(s, a.now), phase: 'DECLINED', answers: {}, errors: {} };
    case 'done':
      // Sent and stored (R-12): the thank-you page replaces the form; timing stops.
      return { ...settle(s, a.now), phase: 'DONE', errors: {} };
    case 'pause':
      return settle(s, a.now);
    case 'restore': {
      // R-01/R-11: a draft carries the consent it was written under; only "Ya" restores.
      if (a.consent !== CONSENT_YES || a.step < 1 || a.step >= s.steps.length) return s;
      const pageTimesMs = Object.fromEntries(
        Object.entries(a.pageTimes).map(([k, v]) => [Number(k), v * 1000]),
      );
      return {
        ...s,
        step: a.step,
        consent: CONSENT_YES,
        answers: { ...a.answers },
        errors: {},
        pageTimesMs,
        runningSince: a.now,
        optionOrder: a.optionOrder,
      };
    }
    case 'optionOrder':
      // Fixed once shown: never reshuffled in front of the respondent.
      return s.optionOrder ? s : { ...s, optionOrder: a.order };
    case 'stop':
      // R-11a: everything dropped locally; nothing is sent.
      return { ...settle(s, a.now), phase: 'STOPPED', answers: {}, errors: {}, pageTimesMs: {} };
    case 'resume':
      return s.runningSince === null && s.phase === 'FILLING' ? { ...s, runningSince: a.now } : s;
  }
}

/** TIME_PAGE_0..n in whole seconds, including the interval still running. */
export function pageTimesSeconds(s: SurveyState, now: number, count: number) {
  const ms = settle(s, now).pageTimesMs;
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => [String(i), Math.round((ms[i] ?? 0) / 1000)]),
  ) as Record<string, number>;
}

/** Zod issues → first error code per top-level answer key. */
export function issuesToErrors(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): Record<string, ErrorCode> {
  const out: Record<string, ErrorCode> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? '');
    if (key && !(key in out)) out[key] = issue.message as ErrorCode;
  }
  return out;
}
