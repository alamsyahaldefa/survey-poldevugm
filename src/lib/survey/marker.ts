// "Already filled" marker (R-13, arch §5.3): kementrans_survey_v4:{mode}:done = timestamp.
// Browser-only and best effort: without localStorage the survey still works.
import type { Mode } from '@/lib/validation';

export const doneKey = (mode: Mode) => `kementrans_survey_v4:${mode}:done`;

export function readDone(mode: Mode): string | null {
  try {
    return window.localStorage.getItem(doneKey(mode));
  } catch {
    return null;
  }
}

export function writeDone(mode: Mode, now: Date): void {
  try {
    window.localStorage.setItem(doneKey(mode), now.toISOString());
  } catch {
    // Private mode / storage disabled: nothing else to do.
  }
}
