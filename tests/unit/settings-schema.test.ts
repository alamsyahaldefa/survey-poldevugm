import { describe, expect, it } from 'vitest';
import { dateToWib, settingsSchema, wibToDate } from '@/lib/validation/settings';

const valid = {
  isOpen: true,
  openAt: '2027-01-05T08:00',
  closeAt: '2027-01-31T23:59',
  pilotEnabled: false,
  randomizeA8A10: false,
  smallCellThreshold: 10,
  speedFlagSeconds: 300,
  totalPopulation: 746,
};
const issues = (v: unknown) => {
  const r = settingsSchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')}:${i.message}`);
};

describe('settingsSchema (R-21)', () => {
  it('accepts a full valid body; times are WIB', () => {
    const r = settingsSchema.parse(valid);
    expect(r.openAt?.toISOString()).toBe('2027-01-05T01:00:00.000Z');
    expect(r.closeAt?.toISOString()).toBe('2027-01-31T16:59:00.000Z');
  });

  it('empty schedule = null', () => {
    const r = settingsSchema.parse({ ...valid, openAt: '', closeAt: '' });
    expect(r.openAt).toBeNull();
    expect(r.closeAt).toBeNull();
  });

  it('rejects close before or equal to open', () => {
    expect(issues({ ...valid, closeAt: '2027-01-05T08:00' })).toEqual(['closeAt:closeBeforeOpen']);
    expect(issues({ ...valid, closeAt: '2027-01-04T08:00' })).toEqual(['closeAt:closeBeforeOpen']);
  });

  it('reports the schedule error together with other field errors', () => {
    expect(issues({ ...valid, closeAt: '2027-01-01T08:00', smallCellThreshold: '' })).toEqual([
      'smallCellThreshold:Invalid input: expected number, received string',
      'closeAt:closeBeforeOpen',
    ]);
  });

  it('rejects invalid date-times', () => {
    expect(issues({ ...valid, openAt: '2027-02-30T08:00' })).toEqual(['openAt:datetime']);
    expect(issues({ ...valid, openAt: '2027-01-05' })).toEqual(['openAt:datetime']);
    expect(issues({ ...valid, openAt: '2027-01-05T24:00' })).toEqual(['openAt:datetime']);
  });

  it('numbers: integers in range, empty or string never becomes 0', () => {
    expect(issues({ ...valid, smallCellThreshold: 0 })).toHaveLength(1);
    expect(issues({ ...valid, smallCellThreshold: 2.5 })).toHaveLength(1);
    expect(issues({ ...valid, smallCellThreshold: '' })).toHaveLength(1);
    expect(issues({ ...valid, speedFlagSeconds: 0 })).toEqual([]);
    expect(issues({ ...valid, speedFlagSeconds: -1 })).toHaveLength(1);
    expect(issues({ ...valid, totalPopulation: '746' })).toHaveLength(1);
  });

  it('is strict: unknown fields and instrumentVersion are rejected', () => {
    expect(issues({ ...valid, instrumentVersion: 'V5' })).toHaveLength(1);
    const missing = Object.fromEntries(Object.entries(valid).filter(([k]) => k !== 'isOpen'));
    expect(issues(missing)).toHaveLength(1);
  });

  it('dateToWib is the inverse of wibToDate', () => {
    expect(dateToWib(wibToDate('2027-12-31T23:30'))).toBe('2027-12-31T23:30');
    expect(dateToWib(null)).toBe('');
  });
});
