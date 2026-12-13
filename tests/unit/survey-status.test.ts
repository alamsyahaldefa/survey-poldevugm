import { describe, expect, it } from 'vitest';
import { surveyStatus, type StatusSettings } from '@/lib/settings/status';

const base: StatusSettings = { isOpen: false, openAt: null, closeAt: null, pilotEnabled: false };
const now = new Date('2026-12-20T03:00:00Z');
const before = new Date('2026-12-01T00:00:00Z');
const after = new Date('2027-01-20T00:00:00Z');

describe('surveyStatus (R-15)', () => {
  it.each<[string, Partial<StatusSettings>, string]>([
    ['default seed = not open', {}, 'notOpen'],
    ['switched on, no schedule', { isOpen: true }, 'open'],
    ['switched on, inside schedule', { isOpen: true, openAt: before, closeAt: after }, 'open'],
    ['switched on, before openAt', { isOpen: true, openAt: after }, 'notOpen'],
    ['switched on, after closeAt', { isOpen: true, closeAt: before }, 'closed'],
    ['switched off after it opened', { isOpen: false, openAt: before }, 'closed'],
    ['switched off, closeAt passed', { isOpen: false, closeAt: before }, 'closed'],
  ])('%s', (_l, s, expected) => {
    expect(surveyStatus({ ...base, ...s }, 'OFFICIAL', now)).toBe(expected);
  });

  it('closeAt is exclusive', () => {
    expect(surveyStatus({ ...base, isOpen: true, closeAt: now }, 'OFFICIAL', now)).toBe('closed');
  });

  it('pilot follows pilotEnabled only', () => {
    expect(surveyStatus({ ...base, pilotEnabled: true }, 'PILOT', now)).toBe('open');
    expect(surveyStatus({ ...base, isOpen: true }, 'PILOT', now)).toBe('closed');
  });
});
