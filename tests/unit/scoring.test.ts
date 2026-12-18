import { describe, expect, it } from 'vitest';
import { matrices, ocaiAspects } from '@/lib/instrument';
import { OCAI_VERSIONS } from '@/lib/instrument/versions';
import {
  dupFlags,
  flagSpeed,
  flagStraight,
  ocaiSame,
  straightMatrices,
  straightOcai,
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
import { SAMPLE_EKS, SAMPLE_EXP, setOcai, validAnswers, validAnswersV4 } from './fixtures';

type Row = [number, number, number, number]; // A B C D
const sum = (v: Record<string, number>) => Object.values(v).reduce((a, b) => a + b, 0);

/** V4 (archive) answers: 100-point allocations under _CUR/_PREF. */
function withOcai(cur: Row[], pref: Row[]): Answers {
  return setOcai(validAnswersV4(), cur, pref, ['CUR', 'PREF']);
}
/** V5 answers: independent 1–10 ratings under _EKS/_EXP. */
function withV5(eks: Row[], exp: Row[]): Answers {
  return setOcai(validAnswers(), eks, exp);
}

// ---------- V5: independent 1–10 ----------
// Fixture 1 = prototype sample data (fixtures.ts). Hand-computed:
//   EKS sums over aspects: Clan 7+6+7+7+6+6 = 39, Adhocracy 5+5+5+4+5+5 = 29,
//     Market 6+7+6+6+7+7 = 39, Hierarchy 8+8+7+8+8+8 = 47        → ÷ 6
//   EXP sums: Clan 8+8+9+8+8+8 = 49, Adhocracy 8+8+8+8+9+9 = 50,
//     Market 8+8+8+8+9+9 = 50, Hierarchy 7+8+8+7+8+8 = 46         → ÷ 6
//   Relative: aspect sums EKS 26, 26, 25, 25, 26, 26; EXP 31, 32, 33, 31, 34, 34.
const v5 = validAnswers();
describe('OCAI V5 scores: prototype sample data', () => {
  const s = responseScores(v5, 'V5');
  it('absolute = mean of 6 aspects; GAP = EXP − EKS', () => {
    expect(s.CUR.Clan).toBeCloseTo(39 / 6, 12); // 6,5
    expect(s.CUR.Adhocracy).toBeCloseTo(29 / 6, 12);
    expect(s.CUR.Market).toBeCloseTo(39 / 6, 12);
    expect(s.CUR.Hierarchy).toBeCloseTo(47 / 6, 12);
    expect(s.PREF.Clan).toBeCloseTo(49 / 6, 12);
    expect(s.PREF.Adhocracy).toBeCloseTo(50 / 6, 12);
    expect(s.PREF.Market).toBeCloseTo(50 / 6, 12);
    expect(s.PREF.Hierarchy).toBeCloseTo(46 / 6, 12);
    expect(s.GAP.Clan).toBeCloseTo(10 / 6, 12);
    expect(s.GAP.Adhocracy).toBeCloseTo(21 / 6, 12);
    expect(s.GAP.Hierarchy).toBeCloseTo(-1 / 6, 12);
  });
  it('relative = per aspect type ÷ Σ4 × 100, then mean over aspects', () => {
    const r = s.rel!;
    expect(r.CUR.Clan).toBeCloseTo((((7 + 6 + 6 + 6) / 26 + (7 + 7) / 25) / 6) * 100, 10);
    expect(r.CUR.Adhocracy).toBeCloseTo((((5 + 5 + 5 + 5) / 26 + (5 + 4) / 25) / 6) * 100, 10);
    expect(r.PREF.Clan).toBeCloseTo(
      ((8 / 31 + 8 / 32 + 9 / 33 + 8 / 31 + 8 / 34 + 8 / 34) / 6) * 100,
      10,
    );
    expect(r.GAP.Market).toBeCloseTo(r.PREF.Market - r.CUR.Market, 12);
    expect(r.CUR.Clan).toBeCloseTo(25.358974358974, 9); // printed check value
  });
  it('per aspect: aspect 1 raw and relative', () => {
    const a1 = aspectValues(v5, 1, 'V5');
    expect(a1.CUR).toEqual({ Clan: 7, Adhocracy: 5, Market: 6, Hierarchy: 8 });
    expect(a1.rel!.CUR.Hierarchy).toBeCloseTo((8 / 26) * 100, 12);
    expect(a1.rel!.PREF.Hierarchy).toBeCloseTo((7 / 31) * 100, 12);
  });
  it('extremes: all 1 → EKS 1 and REL 25; EXP all 10 → GAP 9, GAP_REL 0', () => {
    const ones = Array.from({ length: 6 }, () => [1, 1, 1, 1] as Row);
    const tens = Array.from({ length: 6 }, () => [10, 10, 10, 10] as Row);
    const x = responseScores(withV5(ones, tens), 'V5');
    for (const t of OCAI_TYPES) {
      expect(x.CUR[t]).toBe(1);
      expect(x.GAP[t]).toBe(9);
      expect(x.rel!.CUR[t]).toBeCloseTo(25, 12);
      expect(x.rel!.GAP[t]).toBeCloseTo(0, 12);
    }
  });
  it('mean of two respondents (absolute and relative)', () => {
    const other = withV5(
      Array.from({ length: 6 }, () => [10, 1, 1, 1] as Row),
      Array.from({ length: 6 }, () => [1, 1, 1, 10] as Row),
    );
    const m = meanScores([v5, other], 'V5')!;
    expect(m.CUR.Clan).toBeCloseTo((39 / 6 + 10) / 2, 12);
    expect(m.rel!.CUR.Clan).toBeCloseTo((s.rel!.CUR.Clan + (10 / 13) * 100) / 2, 10);
    expect(m.rel!.PREF.Hierarchy).toBeCloseTo((s.rel!.PREF.Hierarchy + (10 / 13) * 100) / 2, 10);
  });
  it('V4 answers have no relative profile; V5 scoring rejects V4 keys', () => {
    expect(responseScores(validAnswersV4(), 'V4').rel).toBeUndefined();
    expect(() => responseScores(validAnswersV4(), 'V5')).toThrow(/OCAI_1A_EKS/);
  });
});

describe('invariant V5: Σ relative of the four types = 100 (EKS and EXP)', () => {
  let seed = 7;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const rating = (): Row => [0, 0, 0, 0].map(() => 1 + Math.floor(rand() * 10)) as Row;
  const people = Array.from({ length: 200 }, () =>
    withV5(Array.from({ length: 6 }, rating), Array.from({ length: 6 }, rating)),
  );
  it('per respondent, group mean and every aspect mean', () => {
    for (const a of [v5, ...people]) {
      const r = responseScores(a, 'V5').rel!;
      expect(sum(r.CUR)).toBeCloseTo(100, 9);
      expect(sum(r.PREF)).toBeCloseTo(100, 9);
      expect(sum(r.GAP)).toBeCloseTo(0, 9);
    }
    const m = meanScores(people, 'V5')!;
    expect(sum(m.rel!.CUR)).toBeCloseTo(100, 9);
    expect(sum(m.rel!.PREF)).toBeCloseTo(100, 9);
    for (const a of meanAspectScores(people, 'V5')) {
      expect(sum(a.scores!.rel!.CUR)).toBeCloseTo(100, 9);
      expect(sum(a.scores!.rel!.PREF)).toBeCloseTo(100, 9);
    }
  });
});

// ---------- V4 (archive): 100-point allocations ----------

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
const r2 = validAnswersV4(); // CUR 40/10/20/30, PREF 25/25/30/20 on every aspect

describe('OCAI V4 scores: hand-computed fixture', () => {
  it('one respondent: type = mean of 1X..6X; GAP = PREF − CUR at full precision', () => {
    const s = responseScores(r1, 'V4');
    expect(s.CUR.Clan).toBeCloseTo(155 / 6, 12);
    expect(s.CUR.Adhocracy).toBeCloseTo(205 / 6, 12);
    expect(s.CUR.Market).toBeCloseTo(130 / 6, 12);
    expect(s.CUR.Hierarchy).toBeCloseTo(110 / 6, 12);
    expect(s.PREF).toEqual({ Clan: 25, Adhocracy: 25, Market: 25, Hierarchy: 25 });
    expect(s.GAP.Clan).toBeCloseTo(25 - 155 / 6, 12); // −0,8333…
    expect(s.GAP.Adhocracy).toBeCloseTo(25 - 205 / 6, 12);
  });

  it('mean of two respondents', () => {
    const m = meanScores([r1, r2], 'V4')!;
    expect(m.CUR.Clan).toBeCloseTo((155 / 6 + 40) / 2, 12); // 32,9166…
    expect(m.CUR.Adhocracy).toBeCloseTo((205 / 6 + 10) / 2, 12);
    expect(m.PREF.Market).toBeCloseTo((25 + 30) / 2, 12);
    expect(m.GAP.Hierarchy).toBeCloseTo((25 + 20) / 2 - (110 / 6 + 30) / 2, 12);
    expect(meanScores([], 'V4')).toBeNull();
  });

  it('per aspect: aspect 6 of r1 and mean over r1, r2', () => {
    expect(aspectValues(r1, 6, 'V4').CUR).toEqual({
      Clan: 0,
      Adhocracy: 100,
      Market: 0,
      Hierarchy: 0,
    });
    const aspects = meanAspectScores([r1, r2], 'V4');
    expect(aspects.map((a) => a.aspect)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(aspects[0].title).toBe(ocaiAspects[0].title);
    expect(aspects[5].scores!.CUR).toEqual({ Clan: 20, Adhocracy: 55, Market: 10, Hierarchy: 15 });
    expect(aspects[5].scores!.GAP.Adhocracy).toBe(-30);
  });

  it('CUR = PREF is valid and gives GAP 0', () => {
    const same = withOcai(R1_CUR, R1_CUR);
    for (const t of OCAI_TYPES) expect(responseScores(same, 'V4').GAP[t]).toBe(0);
  });

  it('a missing value throws (never treated as 0)', () => {
    const a = { ...r2 };
    delete a.OCAI_3B_CUR;
    expect(() => responseScores(a, 'V4')).toThrow(/OCAI_3B_CUR/);
  });
});

describe('invariant V4: Σ of the four types = 100 for CUR and PREF', () => {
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

  it('per respondent (fixture + 200 random)', () => {
    for (const a of [r1, r2, ...people]) {
      const s = responseScores(a, 'V4');
      expect(sum(s.CUR)).toBeCloseTo(100, 9);
      expect(sum(s.PREF)).toBeCloseTo(100, 9);
      expect(sum(s.GAP)).toBeCloseTo(0, 9);
    }
  });

  it('for the group mean and every aspect mean', () => {
    const m = meanScores(people, 'V4')!;
    expect(sum(m.CUR)).toBeCloseTo(100, 9);
    expect(sum(m.PREF)).toBeCloseTo(100, 9);
    for (const a of meanAspectScores(people, 'V4')) {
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
    expect(flagStraight(vary(a, 3))).toBe(false); // 3 straight (OCAI sample is not flat)
  });

  it('OCAI_SAME (V4) counts aspects with identical CUR and PREF', () => {
    expect(ocaiSame(r2, 'V4')).toBe(0);
    expect(ocaiSame(withOcai(R1_CUR, R1_CUR), 'V4')).toBe(6);
    const partly = withOcai(R1_CUR, [...R1_CUR.slice(0, 2), ...FLAT.slice(2)]);
    expect(ocaiSame(partly, 'V4')).toBe(2); // aspects 1 and 2; 3–6 differ (R1 CUR is not flat there)
  });

  it('OCAI_SAME (V5) counts aspects whose four EKS equal the four EXP', () => {
    expect(ocaiSame(v5, 'V5')).toBe(0);
    expect(ocaiSame(withV5(SAMPLE_EKS, SAMPLE_EKS), 'V5')).toBe(6);
    const partly = withV5(SAMPLE_EKS, [...SAMPLE_EKS.slice(0, 3), ...SAMPLE_EXP.slice(3)]);
    expect(ocaiSame(partly, 'V5')).toBe(3);
    const oneOff = withV5(SAMPLE_EKS, SAMPLE_EKS);
    oneOff.OCAI_2D_EXP = 9; // one statement differs → aspect 2 no longer identical
    expect(ocaiSame(oneOff, 'V5')).toBe(5);
  });

  it('FLAG_STRAIGHT (V5): all 48 OCAI ratings equal also flags; V4 never by OCAI', () => {
    const fives = Array.from({ length: 6 }, () => [5, 5, 5, 5] as Row);
    const flat = withV5(fives, fives);
    matrices.forEach((m, i) => (flat[m.rows[0].key] = (i % 5) + 1)); // break matrix straightness
    flat[matrices[0].rows[0].key] = 1;
    expect(straightMatrices(flat)).toBeLessThan(4);
    expect(straightOcai(flat, 'V5')).toBe(true);
    expect(flagStraight(flat, 'V5')).toBe(true);
    const almost = { ...flat, OCAI_6D_EXP: 6 };
    expect(straightOcai(almost, 'V5')).toBe(false);
    expect(flagStraight(almost, 'V5')).toBe(false);
    expect(straightOcai(validAnswersV4(), 'V4')).toBe(false);
    expect(OCAI_VERSIONS.V5.keys).toHaveLength(48);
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
