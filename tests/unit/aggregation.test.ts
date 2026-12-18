import { describe, expect, it } from 'vitest';
import { a7Item, matrices, multiItems } from '@/lib/instrument';
import { applyDemoFilter, parseResultsFilter } from '@/lib/aggregation/filter';
import { computeResults } from '@/lib/aggregation/results';
import { validAnswers } from './fixtures';

const person = (over: Record<string, unknown> = {}) => ({ ...validAnswers(), ...over });

describe('parseResultsFilter (one code per D, validated against the instrument)', () => {
  it('defaults to official, no demographic filter', () => {
    expect(parseResultsFilter({})).toEqual({
      mode: 'OFFICIAL',
      version: 'V5',
      demo: {},
      d9Ignored: false,
    });
    expect(parseResultsFilter({ version: 'V4' }).version).toBe('V4');
    expect(parseResultsFilter({ version: 'V9' }).version).toBe('V5');
  });

  it('keeps valid codes, drops unknown or malformed ones', () => {
    const f = parseResultsFilter({ mode: 'PILOT', D1: '2', D3: '99', D4: 'x', D8: '1', D9: '105' });
    expect(f).toEqual({
      mode: 'PILOT',
      version: 'V5',
      demo: { D1: 2, D8: 1, D9: 105 },
      d9Ignored: false,
    });
  });

  it('D9 not belonging to D8 is ignored and reported', () => {
    expect(parseResultsFilter({ D8: '2', D9: '105' })).toEqual({
      mode: 'OFFICIAL',
      version: 'V5',
      demo: { D8: 2 },
      d9Ignored: true,
    });
  });

  it('first value wins when a key repeats (one value per dimension)', () => {
    expect(parseResultsFilter({ D1: ['1', '2'] }).demo).toEqual({ D1: 1 });
  });

  it('applyDemoFilter combines dimensions with AND', () => {
    const list = [person({ D1: 1, D3: 2 }), person({ D1: 1, D3: 3 }), person({ D1: 2, D3: 2 })];
    expect(applyDemoFilter(list, { D1: 1 })).toHaveLength(2);
    expect(applyDemoFilter(list, { D1: 1, D3: 2 })).toHaveLength(1);
    expect(applyDemoFilter(list, {})).toHaveLength(3);
  });
});

describe('computeResults (R-23, V4 analysis notes)', () => {
  // 4 respondents with hand-picked values.
  const a1 = matrices[0].rows[0].key; // A1_1
  const a2 = matrices[1].rows[0].key; // A2_1
  const a3 = matrices[2].rows[0].key; // A3_1
  const list = [
    person({ [a1]: 5, [a2]: 1, [a3]: 5, A4_5: 5, A7: 1, A8: [1, 4], A8_OTHER: undefined }),
    person({ [a1]: 4, [a2]: 3, [a3]: 3, A4_5: 4, A7: 2, A8: [1, 12], A8_OTHER: '  Rapat  ' }),
    person({ [a1]: 3, [a2]: 4, [a3]: 2, A4_5: 1, A7: 3, A8: [1], A8_OTHER: undefined }),
    person({ [a1]: 1, [a2]: 4, [a3]: 1, A4_5: 2, A7: 5, A8: [4, 12], A8_OTHER: 'Grup WA' }),
  ];
  const r = computeResults(list, 10);
  const row = (mk: number, key: string) => r.matrices[mk].rows.find((x) => x.key === key)!;

  it('n and belowThreshold on the whole and on every block', () => {
    expect(r).toMatchObject({ n: 4, belowThreshold: true, threshold: 10 });
    const blocks = [r.ocai, r.a7, ...r.matrices, ...r.multi];
    for (const b of blocks) expect(b).toMatchObject({ n: 4, belowThreshold: true });
    expect(
      computeResults(
        Array.from({ length: 10 }, () => person()),
        10,
      ).belowThreshold,
    ).toBe(false);
  });

  it('A1: % 4–5', () => {
    expect(row(0, a1).summary).toEqual([{ label: 'Memahami/sangat memahami (4–5)', pct: 0.5 }]);
    expect(row(0, a1).dist.map((d) => d.count)).toEqual([1, 0, 1, 1, 1]);
  });

  it('A2: distribution over 4 options + % 3–4', () => {
    expect(row(1, a2).dist).toHaveLength(4);
    expect(row(1, a2).summary[0].pct).toBe(0.75);
  });

  it('A3: positive / neutral / negative', () => {
    expect(row(2, a3).summary.map((s) => s.pct)).toEqual([0.25, 0.25, 0.5]);
  });

  it('A4_5 is negatively worded: flagged, values not reversed', () => {
    const r45 = row(3, 'A4_5');
    expect(r45.negative).toBe(true);
    expect(r45.summary[0].pct).toBe(0.5); // codes 5 and 4 counted as "sering", as answered
    expect(row(4, 'A5_3').negative).toBe(true);
    expect(row(4, 'A5_1').negative).toBe(false);
  });

  it('A7: inhibit / neutral / support', () => {
    expect(r.a7.row.summary.map((s) => s.pct)).toEqual([0.5, 0.25, 0.25]);
    expect(r.a7.title).toBe(a7Item.title);
  });

  it('A8: % of valid respondents, ranked; total may exceed 100%; Lainnya texts', () => {
    const a8 = r.multi[0];
    expect(a8.key).toBe('A8');
    expect(a8.ranking.slice(0, 3).map((x) => [x.code, x.pct])).toEqual([
      [1, 0.75],
      [4, 0.5],
      [12, 0.5],
    ]);
    expect(a8.ranking).toHaveLength(multiItems[0].options.length);
    expect(a8.ranking.reduce((s, x) => s + (x.pct ?? 0), 0)).toBeGreaterThan(1);
    expect(a8.others).toEqual(['Rapat', 'Grup WA']);
  });

  it('OCAI block uses the scoring module', () => {
    expect(r.ocai.overall!.CUR.Clan).toBeCloseTo(39 / 6, 12); // V5 sample data
    expect(r.ocai.overall!.rel).toBeDefined();
    expect(r.version).toBe('V5');
    expect(r.ocai.aspects).toHaveLength(6);
  });

  it('no composite index for Bagian III', () => {
    const keys =
      JSON.stringify(Object.keys(r)) + JSON.stringify(r.matrices.map((m) => Object.keys(m)));
    expect(keys).not.toMatch(/index|indeks|total|composite|mean/i);
  });

  it('empty selection: n = 0, percentages null, OCAI null', () => {
    const e = computeResults([], 10);
    expect(e).toMatchObject({ n: 0, belowThreshold: true });
    expect(e.ocai.overall).toBeNull();
    expect(e.matrices[0].rows[0].summary[0].pct).toBeNull();
    expect(e.multi[0].ranking[0].pct).toBeNull();
  });
});
