import { describe, expect, it } from 'vitest';
import { PG_SESSION_OPTIONS, pgAdapterConfig } from '@/lib/db/config';
import { d9ByD8 } from '@/lib/instrument';
import { parseFilter } from '@/lib/monitoring/filter';
import { formatDuration, formatRate } from '@/lib/monitoring/format';
import { parsePopulationCsv } from '@/lib/monitoring/population';
import { computeMonitoring, median, type MonitoringRow } from '@/lib/monitoring/stats';

const allUnits = [...d9ByD8.values()].flat();
const csv = (rows: string[], header = 'd8,d9,populasi', eol = '\n') => [header, ...rows].join(eol);
const fullRows = (pop = 10) => allUnits.map((u) => `${u.d8},${u.code},${pop}`);

describe('DB connection is pinned to UTC in every environment', () => {
  it('adapter options set TimeZone=UTC', () => {
    expect(PG_SESSION_OPTIONS).toBe('-c TimeZone=UTC');
    expect(pgAdapterConfig('postgres://x')).toEqual({
      connectionString: 'postgres://x',
      options: '-c TimeZone=UTC',
    });
  });
});

describe('parsePopulationCsv (R-22)', () => {
  it('accepts all 33 units (V4: 15/7/7/4); BOM, CRLF, semicolon, blank lines', () => {
    expect(allUnits).toHaveLength(33);
    const ok = parsePopulationCsv(csv(fullRows(), 'd8,d9,populasi'));
    expect(ok.ok && ok.rows).toHaveLength(33);
    const excel = parsePopulationCsv(
      '﻿' + csv([...fullRows().map((r) => r.replaceAll(',', ';')), ''], 'D8;D9;Populasi', '\r\n'),
    );
    expect(excel.ok).toBe(true);
    if (excel.ok) expect(excel.rows[0]).toEqual({ d8Code: 1, d9Code: 101, population: 10 });
  });

  it('rejects a wrong header', () => {
    const r = parsePopulationCsv(csv(fullRows(), 'unit,populasi'));
    expect(r).toEqual({
      ok: false,
      errors: [{ line: 1, message: 'Baris judul harus: d8,d9,populasi' }],
    });
  });

  it('rejects D9 not belonging to D8, unknown D8, bad numbers, duplicates — with line numbers', () => {
    const rows = fullRows();
    rows[0] = '2,101,10'; // line 2: 101 is a D8=1 unit
    rows[1] = '9,102,10'; // line 3
    rows[2] = '1,103,1.5'; // line 4
    rows[3] = '1,104,-1'; // line 5
    rows[4] = '1,105'; // line 6
    rows.push('1,106,3'); // duplicate of line 7
    const r = parsePopulationCsv(csv(rows));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.map((e) => e.line)).toEqual([2, 3, 4, 5, 6, 35]);
      expect(r.errors[0].message).toContain('bukan unit milik d8 2');
      expect(r.errors[5].message).toContain('baris 7');
    }
  });

  it('decimal-looking D9 like 1.10 is rejected (codes are integers)', () => {
    const rows = fullRows();
    rows[9] = '1,1.10,10';
    expect(parsePopulationCsv(csv(rows)).ok).toBe(false);
  });

  it('requires every unit', () => {
    const r = parsePopulationCsv(csv(fullRows().slice(0, 32)));
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.errors[0]).toMatchObject({ line: 0, message: expect.stringContaining('404') });
  });

  it('empty file', () => {
    expect(parsePopulationCsv('\n\n').ok).toBe(false);
  });
});

const at = (iso: string, d9 = 101, durationSec = 600): MonitoringRow => ({
  submittedAt: new Date(iso),
  durationSec,
  d8: Math.floor(d9 / 100),
  d9,
});

describe('computeMonitoring (R-22)', () => {
  const now = new Date('2027-01-07T03:00:00Z'); // 10.00 WIB, 7 Jan

  it('groups by WIB day: 23.30 WIB stays on its day, 00.30 WIB goes to the next', () => {
    const m = computeMonitoring({
      rows: [
        at('2027-01-05T16:30:00Z'), // 5 Jan 23.30 WIB
        at('2027-01-05T17:30:00Z'), // 6 Jan 00.30 WIB (UTC date still 5 Jan)
        at('2027-01-05T02:00:00Z'), // 5 Jan 09.00 WIB
      ],
      declined: 0,
      now,
      population: [],
      totalPopulation: 746,
    });
    expect(m.daily).toEqual([
      { day: '2027-01-05', count: 2 },
      { day: '2027-01-06', count: 1 },
      { day: '2027-01-07', count: 0 }, // series runs to today (WIB) with zero days filled
    ]);
  });

  it('"today" counts the WIB day of `now`', () => {
    const m = computeMonitoring({
      rows: [at('2027-01-06T16:59:00Z'), at('2027-01-06T17:01:00Z'), at('2027-01-07T02:00:00Z')],
      declined: 0,
      now,
      population: [],
      totalPopulation: 746,
    });
    expect(m.today).toBe(2); // 7 Jan 00.01 and 09.00 WIB; 6 Jan 23.59 WIB is yesterday
  });

  it('cards: n, declined, median, rate vs totalPopulation', () => {
    const m = computeMonitoring({
      rows: [
        at('2027-01-06T01:00:00Z', 101, 300),
        at('2027-01-06T01:00:00Z', 102, 900),
        at('2027-01-06T01:00:00Z', 201, 600),
        at('2027-01-06T01:00:00Z', 201, 1200),
      ],
      declined: 3,
      now,
      population: [],
      totalPopulation: 400,
    });
    expect(m).toMatchObject({ n: 4, declined: 3, medianDurationSec: 750, responseRate: 0.01 });
    expect(m.effectivePopulation).toEqual({ value: 400, source: 'setting' });
    expect(m.byD8[0]).toMatchObject({ code: 1, count: 2, population: null, rate: null });
    expect(m.byD8[1].units[0]).toMatchObject({ code: 201, count: 2, population: null });
    expect(m.byD8.map((g) => g.units.length)).toEqual([15, 7, 7, 4]);
  });

  it('uploaded population replaces totalPopulation and adds per-unit rates', () => {
    const population = allUnits.map((u) => ({ d8Code: u.d8, d9Code: u.code, population: 20 }));
    const m = computeMonitoring({
      rows: [
        at('2027-01-06T01:00:00Z', 101),
        at('2027-01-06T01:00:00Z', 101),
        at('2027-01-06T01:00:00Z', 401),
      ],
      declined: 0,
      now,
      population,
      totalPopulation: 746,
    });
    expect(m.effectivePopulation).toEqual({ value: 660, source: 'units' });
    expect(m.responseRate).toBeCloseTo(3 / 660);
    expect(m.byD8[0].units[0]).toMatchObject({ count: 2, population: 20, rate: 0.1 });
    expect(m.byD8[0]).toMatchObject({ count: 2, population: 300 });
    expect(m.byD8[3]).toMatchObject({ count: 1, population: 80, rate: 1 / 80 });
  });

  it('empty data', () => {
    const m = computeMonitoring({
      rows: [],
      declined: 0,
      now,
      population: [],
      totalPopulation: 746,
    });
    expect(m).toMatchObject({
      n: 0,
      today: 0,
      medianDurationSec: null,
      responseRate: 0,
      daily: [],
    });
  });

  it('unknown units are counted separately', () => {
    const m = computeMonitoring({
      rows: [{ ...at('2027-01-06T01:00:00Z'), d9: 201 }],
      declined: 0,
      now,
      population: [],
      totalPopulation: 746,
    });
    expect(m.unknownUnit).toBe(1);
  });
});

describe('helpers', () => {
  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
  it('formats', () => {
    expect(formatRate(0.1234)).toBe('12,3%');
    expect(formatRate(null)).toBe('—');
    expect(formatDuration(754.5)).toBe('12 mnt 35 dtk');
    expect(formatDuration(42)).toBe('42 dtk');
  });
  it('filter defaults to official, excluded left out; junk falls back', () => {
    expect(parseFilter({})).toEqual({ mode: 'OFFICIAL', excluded: 'exclude' });
    expect(parseFilter({ mode: 'ALL', excluded: 'include' })).toEqual({
      mode: 'ALL',
      excluded: 'include',
    });
    expect(parseFilter({ mode: 'x', excluded: ['include', 'exclude'] })).toEqual({
      mode: 'OFFICIAL',
      excluded: 'include',
    });
  });
});

describe('review fixes: population 0 and pilot/ALL rate', () => {
  const now = new Date('2027-01-07T03:00:00Z');
  const rows = [at('2027-01-06T01:00:00Z', 101), at('2027-01-06T01:00:00Z', 401)];
  const withPop = (fn: (code: number) => number) =>
    allUnits.map((u) => ({ d8Code: u.d8, d9Code: u.code, population: fn(u.code) }));

  it('CSV: population 0 is valid', () => {
    const r = parsePopulationCsv(
      csv(allUnits.map((u) => `${u.d8},${u.code},${u.code === 101 ? 0 : 5}`)),
    );
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.rows.find((x) => x.d9Code === 101)?.population).toBe(0);
  });

  it('unit with population 0 → rate null ("—"); others still computed', () => {
    const m = computeMonitoring({
      rows,
      declined: 0,
      now,
      population: withPop((c) => (c === 101 ? 0 : 10)),
      totalPopulation: 746,
    });
    expect(m.byD8[0].units[0]).toMatchObject({ code: 101, count: 1, population: 0, rate: null });
    expect(formatRate(m.byD8[0].units[0].rate)).toBe('—');
    expect(m.byD8[3].units[0]).toMatchObject({ code: 401, rate: 0.1 });
  });

  it('D8 group with all units 0, and Σ = 0 overall → "—"', () => {
    const m = computeMonitoring({
      rows,
      declined: 0,
      now,
      population: withPop(() => 0),
      totalPopulation: 746,
    });
    expect(m.byD8[0]).toMatchObject({ population: 0, rate: null });
    expect(m.effectivePopulation).toEqual({ value: 0, source: 'units' });
    expect(m.responseRate).toBeNull();
  });

  it('mode PILOT: rate not applicable', () => {
    const m = computeMonitoring({
      rows,
      mode: 'PILOT',
      declined: 0,
      now,
      population: [],
      totalPopulation: 746,
    });
    expect(m).toMatchObject({ responseRate: null, rateNote: 'pilot' });
  });

  it('mode ALL: numerator = official responses only', () => {
    const m = computeMonitoring({
      rows,
      mode: 'ALL',
      officialCount: 1,
      declined: 0,
      now,
      population: [],
      totalPopulation: 100,
    });
    expect(m).toMatchObject({ n: 2, responseRate: 0.01, rateNote: 'officialOnly' });
  });

  it('mode OFFICIAL (default): no note', () => {
    const m = computeMonitoring({ rows, declined: 0, now, population: [], totalPopulation: 100 });
    expect(m).toMatchObject({ responseRate: 0.02, rateNote: null });
  });
});
