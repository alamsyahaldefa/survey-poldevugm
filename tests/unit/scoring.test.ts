import { describe, expect, it } from 'vitest';
import { matrices, ocaiAspects } from '@/lib/instrument';
import {
  dupFlags,
  flagSpeed,
  flagStraight,
  ocaiSame,
  straightMatrices,
  type DupInput,
} from '@/lib/scoring/flags';
import {
  aspectValues,
  exportScore,
  formatGap,
  formatScore,
  meanAspectScores,
  meanScores,
  responseScores,
  type Answers,
} from '@/lib/scoring/ocai';
import { OCAI_TYPES } from '@/lib/scoring/types';
import { validAnswers } from './fixtures';

type Row = [number, number, number, number]; // A B C D
function withOcai(cur: Row[], pref: Row[]): Answers {
  const a = validAnswers();
  cur.forEach((row, i) => row.forEach((v, j) => (a[`OCAI_${i + 1}${'ABCD'[j]}_CUR`] = v)));
  pref.forEach((row, i) => row.forEach((v, j) => (a[`OCAI_${i + 1}${'ABCD'[j]}_PREF`] = v)));
  return a;
}

// Hand-computed fixture. CUR per aspect (A, B, C, D):
//   1: 40 30 20 10 | 2: 25 25 25 25 | 3: 10 20 30 40
//   4: 50  0 25 25 | 5: 30 30 30 10 | 6:  0 100 0  0
// Clan = (40+25+10+50+30+0)/6 = 155/6; Adhocracy = 205/6; Market = 130/6; Hierarchy = 110/6.
// PREF = 25 everywhere → 25 each.
const R1_CUR: Row[] = [
  [40, 30, 20, 10],
  [25, 25, 25, 25],
  [10, 20, 30, 40],
  [50, 0, 25, 25],
  [30, 30, 30, 10],
  [0, 100, 0, 0],
];
const FLAT: Row[] = Array.from({ length: 6 }, () => [25, 25, 25, 25] as Row);
const r1 = withOcai(R1_CUR, FLAT);
const r2 = validAnswers(); // CUR 40/10/20/30, PREF 25/25/30/20 on every aspect

describe('OCAI scores: hand-computed fixture', () => {
  it('one respondent: type = mean of 1X..6X; GAP = PREF − CUR at full precision', () => {
    const s = responseScores(r1);
    expect(s.CUR.Clan).toBeCloseTo(155 / 6, 12);
    expect(s.CUR.Adhocracy).toBeCloseTo(205 / 6, 12);
    expect(s.CUR.Market).toBeCloseTo(130 / 6, 12);
    expect(s.CUR.Hierarchy).toBeCloseTo(110 / 6, 12);
    expect(s.PREF).toEqual({ Clan: 25, Adhocracy: 25, Market: 25, Hierarchy: 25 });
    expect(s.GAP.Clan).toBeCloseTo(25 - 155 / 6, 12); // −0,8333…
    expect(s.GAP.Adhocracy).toBeCloseTo(25 - 205 / 6, 12);
  });

  it('mean of two respondents', () => {
    const m = meanScores([r1, r2])!;
    expect(m.CUR.Clan).toBeCloseTo((155 / 6 + 40) / 2, 12); // 32,9166…
    expect(m.CUR.Adhocracy).toBeCloseTo((205 / 6 + 10) / 2, 12);
    expect(m.PREF.Market).toBeCloseTo((25 + 30) / 2, 12);
    expect(m.GAP.Hierarchy).toBeCloseTo((25 + 20) / 2 - (110 / 6 + 30) / 2, 12);
    expect(meanScores([])).toBeNull();
  });

  it('per aspect: aspect 6 of r1 and mean over r1, r2', () => {
    expect(aspectValues(r1, 6).CUR).toEqual({ Clan: 0, Adhocracy: 100, Market: 0, Hierarchy: 0 });
    const aspects = meanAspectScores([r1, r2]);
    expect(aspects.map((a) => a.aspect)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(aspects[0].title).toBe(ocaiAspects[0].title);
    expect(aspects[5].scores!.CUR).toEqual({ Clan: 20, Adhocracy: 55, Market: 10, Hierarchy: 15 });
    expect(aspects[5].scores!.GAP.Adhocracy).toBe(-30);
  });

  it('CUR = PREF is valid and gives GAP 0', () => {
    const same = withOcai(R1_CUR, R1_CUR);
    for (const t of OCAI_TYPES) expect(responseScores(same).GAP[t]).toBe(0);
  });

  it('a missing value throws (never treated as 0)', () => {
    const a = { ...r2 };
    delete a.OCAI_3B_CUR;
    expect(() => responseScores(a)).toThrow(/OCAI_3B_CUR/);
  });
});

describe('invariant: Σ of the four types = 100 for CUR and PREF', () => {
  // Deterministic pseudo-random valid allocations (each aspect sums to 100).
  let seed = 42;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const allocation = (): Row => {
    const cuts = [rand(), rand(), rand()].map((x) => Math.floor(x * 101)).sort((a, b) => a - b);
    return [cuts[0], cuts[1] - cuts[0], cuts[2] - cuts[1], 100 - cuts[2]];
  };
  const people = Array.from({ length: 200 }, () =>
    withOcai(Array.from({ length: 6 }, allocation), Array.from({ length: 6 }, allocation)),
  );
  const sum = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + b, 0);

  it('per respondent (fixture + 200 random)', () => {
    for (const a of [r1, r2, ...people]) {
      const s = responseScores(a);
      expect(sum(s.CUR)).toBeCloseTo(100, 9);
      expect(sum(s.PREF)).toBeCloseTo(100, 9);
      expect(sum(s.GAP)).toBeCloseTo(0, 9);
    }
  });

  it('for the group mean and every aspect mean', () => {
    const m = meanScores(people)!;
    expect(sum(m.CUR)).toBeCloseTo(100, 9);
    expect(sum(m.PREF)).toBeCloseTo(100, 9);
    for (const a of meanAspectScores(people)) {
      expect(sum(a.scores!.CUR)).toBeCloseTo(100, 9);
      expect(sum(a.scores!.PREF)).toBeCloseTo(100, 9);
    }
  });
});

describe('score formatting (2 decimals on the dashboard, 4 in export)', () => {
  it('formats', () => {
    expect(formatScore(155 / 6)).toBe('25,83');
    expect(formatGap(25 - 155 / 6)).toBe('−0,83');
    expect(formatGap(7.125)).toBe('+7,13');
    expect(formatGap(0.001)).toBe('0,00');
    expect(exportScore(25 - 155 / 6)).toBe('-0.8333');
    expect(exportScore(100 / 3)).toBe('33.3333');
  });
});

describe('quality flags (arch §9)', () => {
  it('FLAG_SPEED: strictly below the threshold', () => {
    expect(flagSpeed(299, 300)).toBe(true);
    expect(flagSpeed(300, 300)).toBe(false);
  });

  it('FLAG_STRAIGHT: ≥ 4 of 6 matrices with one value on every row', () => {
    const a = validAnswers(); // every matrix row = 3 → 6 straight matrices
    expect(straightMatrices(a)).toBe(6);
    const vary = (ans: Answers, count: number) => {
      const out = { ...ans };
      matrices.slice(0, count).forEach((m) => (out[m.rows[0].key] = 1));
      return out;
    };
    expect(flagStraight(vary(a, 2))).toBe(true); // 4 straight
    expect(flagStraight(vary(a, 3))).toBe(false); // 3 straight
  });

  it('OCAI_SAME counts aspects with identical CUR and PREF', () => {
    expect(ocaiSame(r2)).toBe(0);
    expect(ocaiSame(withOcai(R1_CUR, R1_CUR))).toBe(6);
    const partly = withOcai(R1_CUR, [...R1_CUR.slice(0, 2), ...FLAT.slice(2)]);
    expect(ocaiSame(partly)).toBe(2); // aspects 1 and 2; 3–6 differ (R1 CUR is not flat there)
  });

  it('FLAG_DUP: same fingerprint + same D1–D9 within 24 h', () => {
    const t0 = new Date('2027-01-05T00:00:00Z');
    const plus = (min: number) => new Date(t0.getTime() + min * 60_000);
    const row = (id: string, at: Date, fp = 'f', over: Answers = {}): DupInput => ({
      id,
      dupFingerprint: fp,
      submittedAt: at,
      answers: { ...r2, ...over },
    });
    const flagged = dupFlags([
      row('a', t0),
      row('b', plus(24 * 60 - 1)), // 23 h 59 m after a → pair
      row('c', plus(3 * 24 * 60)), // far later
      row('d', plus(3 * 24 * 60 + 24 * 60 + 1)), // 24 h 1 m after c → no
      row('e', t0, 'other'), // other fingerprint
      row('f', plus(5), 'f', { D3: 1 }), // different demographics
    ]);
    expect([...flagged].sort()).toEqual(['a', 'b']);
  });
});
