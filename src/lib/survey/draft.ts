// Local draft (R-11, arch §5.3): kementrans_survey_v4:{mode}. Nothing here touches the network.
// Parsing is pure and unit-tested; storage access is best effort (private mode → unavailable).
import type { Mode } from '@/lib/validation';
import { isValidOptionOrder, type OptionOrder } from './optionOrder';

export const DRAFT_SCHEMA = 1;
export const DRAFT_DEBOUNCE_MS = 500;

export const draftKey = (mode: Mode) => `kementrans_survey_v4:${mode}`;

export interface Draft {
  schema: number;
  instrumentVersion: string;
  submissionId: string;
  /** Consent code at step 0; only "Ya" (1) is ever stored. A draft without it is discarded. */
  consent: 1;
  step: number;
  answers: Record<string, unknown>;
  /** Whole seconds per TIME_PAGE index. */
  pageTimes: Record<string, number>;
  optionOrder: OptionOrder | null;
  updatedAt: string;
}

export type DraftRead =
  | { kind: 'none' }
  | { kind: 'stale' } // other instrument version or unreadable: discard with a notice
  | { kind: 'ok'; draft: Draft };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseDraft(
  raw: string | null,
  instrumentVersion: string,
  stepCount: number,
): DraftRead {
  if (raw === null) return { kind: 'none' };
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    return { kind: 'stale' };
  }
  if (
    !isObject(d) ||
    d.schema !== DRAFT_SCHEMA ||
    d.instrumentVersion !== instrumentVersion ||
    typeof d.submissionId !== 'string' ||
    d.consent !== 1 ||
    !Number.isInteger(d.step) ||
    (d.step as number) < 1 ||
    (d.step as number) >= stepCount ||
    !isObject(d.answers) ||
    !isObject(d.pageTimes)
  ) {
    return { kind: 'stale' };
  }
  const pageTimes = Object.fromEntries(
    Object.entries(d.pageTimes).filter(
      ([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
    ),
  ) as Record<string, number>;
  return {
    kind: 'ok',
    draft: {
      schema: DRAFT_SCHEMA,
      instrumentVersion,
      submissionId: d.submissionId,
      consent: 1,
      step: d.step as number,
      answers: d.answers,
      pageTimes,
      optionOrder: isValidOptionOrder(d.optionOrder) ? d.optionOrder : null,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : '',
    },
  };
}

function storage(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__kementrans_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export const storageAvailable = () => storage() !== null;

export function readDraftRaw(mode: Mode): string | null {
  try {
    return window.localStorage.getItem(draftKey(mode));
  } catch {
    return null;
  }
}

/** Returns false when the draft could not be stored (unavailable or quota). */
export function writeDraft(mode: Mode, draft: Draft): boolean {
  const s = storage();
  if (!s) return false;
  try {
    s.setItem(draftKey(mode), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(mode: Mode): void {
  try {
    window.localStorage.removeItem(draftKey(mode));
  } catch {
    // Nothing stored.
  }
}
