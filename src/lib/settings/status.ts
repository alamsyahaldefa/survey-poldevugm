// Survey status from SurveySettings (R-15, R-18). Pure, so it is unit-tested and shared by
// the page, GET /api/config and POST /api/responses.
import type { Mode } from '@/lib/validation';

export interface StatusSettings {
  isOpen: boolean;
  openAt: Date | null;
  closeAt: Date | null;
  pilotEnabled: boolean;
}

export type SurveyStatus = 'open' | 'notOpen' | 'closed';

/**
 * Official mode: `isOpen` is the manual switch and the schedule narrows it.
 * - now ≥ closeAt → closed
 * - now < openAt → notOpen
 * - otherwise open only if isOpen; when switched off, "closed" once openAt has passed
 *   (it was open before), else "notOpen".
 * Pilot mode: open while pilotEnabled, closed otherwise.
 */
export function surveyStatus(s: StatusSettings, mode: Mode, now: Date): SurveyStatus {
  if (mode === 'PILOT') return s.pilotEnabled ? 'open' : 'closed';
  if (s.closeAt && now >= s.closeAt) return 'closed';
  if (s.openAt && now < s.openAt) return 'notOpen';
  if (s.isOpen) return 'open';
  return s.openAt ? 'closed' : 'notOpen';
}
