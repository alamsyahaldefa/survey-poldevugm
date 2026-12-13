import { describe, expect, it } from 'vitest';
import {
  addDays,
  dateToWib,
  dayRange,
  formatWib,
  longWib,
  shortDayLabel,
  wibDayKey,
  wibIso,
  wibToDate,
} from '@/lib/time/wib';

describe('WIB day keys (UTC+7)', () => {
  it('23.30 WIB belongs to that WIB day, not the next UTC day or the previous one', () => {
    const t = new Date('2027-01-05T16:30:00Z'); // 23.30 WIB on 5 Jan
    expect(wibDayKey(t)).toBe('2027-01-05');
    expect(formatWib(t)).toBe('2027-01-05 23:30 WIB');
  });

  it('00.30 WIB is already the next day although UTC is still the previous day', () => {
    const t = new Date('2027-01-05T17:30:00Z'); // 00.30 WIB on 6 Jan
    expect(t.toISOString().slice(0, 10)).toBe('2027-01-05');
    expect(wibDayKey(t)).toBe('2027-01-06');
  });

  it('day boundary is exactly 17:00 UTC', () => {
    expect(wibDayKey(new Date('2027-01-05T16:59:59.999Z'))).toBe('2027-01-05');
    expect(wibDayKey(new Date('2027-01-05T17:00:00Z'))).toBe('2027-01-06');
  });

  it('wibIso gives ISO 8601 with +07:00 (export WAKTU)', () => {
    expect(wibIso(new Date('2027-01-05T16:30:00Z'))).toBe('2027-01-05T23:30:00+07:00');
    expect(new Date(wibIso(new Date('2027-01-05T16:30:00Z'))).toISOString()).toBe(
      '2027-01-05T16:30:00.000Z',
    );
  });

  it('calendar helpers cross month/year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(dayRange('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(dayRange('2027-01-02', '2027-01-01')).toEqual([]);
    expect(shortDayLabel('2027-08-17')).toBe('17 Agu');
  });

  it('datetime-local round trip', () => {
    expect(wibToDate('2027-01-05T23:30')?.toISOString()).toBe('2027-01-05T16:30:00.000Z');
    expect(dateToWib(wibToDate('2027-01-05T23:30'))).toBe('2027-01-05T23:30');
  });
});

describe('longWib', () => {
  it('formats a UTC instant as a long Indonesian WIB date', () => {
    expect(longWib(new Date('2027-01-05T16:30:00Z'))).toBe('5 Januari 2027 pukul 23.30 WIB');
  });
  it('rolls over to the next WIB day', () => {
    expect(longWib(new Date('2026-12-31T17:00:00Z'))).toBe('1 Januari 2027 pukul 00.00 WIB');
  });
});
