import { describe, expect, it } from 'vitest';
import {
  a7Item,
  allD9Codes,
  buildSteps,
  content,
  d9ByD8,
  demoItems,
  fvItems,
  INSTRUMENT_VERSION,
  isD9OfD8,
  matrices,
  multiItems,
  ocaiAspects,
  ocaiKeys,
} from '@/lib/instrument';

describe('instrument counts match V4', () => {
  it('version', () => expect(INSTRUMENT_VERSION).toBe('V4'));

  it('D1–D8 option counts', () => {
    expect(demoItems.map((d) => [d.key, d.options.length])).toEqual([
      ['D1', 2],
      ['D2', 5],
      ['D3', 5],
      ['D4', 3],
      ['D5', 7],
      ['D6', 3],
      ['D7', 5],
      ['D8', 4],
    ]);
  });

  it('D9 has 15/7/7/4 units', () => {
    expect([1, 2, 3, 4].map((d8) => d9ByD8.get(d8)?.length)).toEqual([15, 7, 7, 4]);
    expect(allD9Codes).toHaveLength(33);
    expect(new Set(allD9Codes).size).toBe(33);
  });

  it('matrix rows A1 3, A2 4, A3–A6 5; scales 5 except A2 (4)', () => {
    expect(matrices.map((m) => m.rows.length)).toEqual([3, 4, 5, 5, 5, 5]);
    expect(matrices.map((m) => m.scale.length)).toEqual([5, 4, 5, 5, 5, 5]);
    // Revision 2026-12-14 (research team): "… Kementrans" added; the 8 (not 7) is the point.
    expect(matrices[1].rows[3].label).toBe('Prinsip 8 Mission Patriot Kementrans');
  });

  it('A7 has 5 options', () => expect(a7Item.options).toHaveLength(5));

  it('A8 12, A9 14, A10 14 options (incl. exclusive and Lainnya), max 3', () => {
    expect(multiItems.map((m) => m.options.length)).toEqual([12, 14, 14]);
    expect(multiItems.every((m) => m.maxSelect === 3)).toBe(true);
  });

  it('OCAI: 6 aspects × 4 statements × 2 columns = 48 keys in A–D order', () => {
    expect(ocaiAspects).toHaveLength(6);
    expect(ocaiKeys).toHaveLength(48);
    expect(ocaiKeys.slice(0, 4)).toEqual([
      'OCAI_1A_CUR',
      'OCAI_1A_PREF',
      'OCAI_1B_CUR',
      'OCAI_1B_PREF',
    ]);
    expect(ocaiKeys.at(-1)).toBe('OCAI_6D_PREF');
  });

  it('FV1–FV3 each have 5 options (pilot only)', () => {
    expect(fvItems.map((f) => f.options.length)).toEqual([5, 5, 5]);
  });
});

describe('derived codes', () => {
  it('D9 codes are integers D8×100 + unit and belong to their D8', () => {
    expect(d9ByD8.get(1)?.[4]).toMatchObject({ code: 105, label: 'Biro Hukum' });
    expect(d9ByD8.get(1)?.[9]?.code).toBe(110); // would be 1.1 as a decimal in Excel
    const ranges = [1, 2, 3, 4].map((d8) => {
      const codes = d9ByD8.get(d8)!.map((o) => o.code);
      return [codes[0], codes.at(-1)];
    });
    expect(ranges).toEqual([
      [101, 115],
      [201, 207],
      [301, 307],
      [401, 404],
    ]);
    expect(allD9Codes.every(Number.isInteger)).toBe(true);
    expect(isD9OfD8(1, 115)).toBe(true);
    expect(isD9OfD8(2, 115)).toBe(false);
    expect(isD9OfD8(4, 405)).toBe(false);
  });

  it('exclusive and Lainnya codes are the last two options', () => {
    for (const m of multiItems) {
      expect(m.exclusiveCode).toBe(m.options.length - 1);
      expect(m.otherCode).toBe(m.options.length);
      expect(m.options[m.exclusiveCode - 1].label).toMatch(/\(pilihan tunggal\)$/);
    }
  });

  it('option labels are passed through verbatim from the JSON', () => {
    expect(multiItems[0].options.map((o) => o.label)).toEqual(content.qs.A8.options);
    expect(ocaiAspects[0].statements[0].text).toBe(content.dims[0].items[0]);
  });
});

describe('steps', () => {
  it('official: intro, demo, 5 diag, OCAI intro, 6 aspects, review; TIME_PAGE 0–13', () => {
    const steps = buildSteps('OFFICIAL');
    expect(steps.map((s) => s.kind)).toEqual([
      'intro',
      'demo',
      'diag',
      'diag',
      'diag',
      'diag',
      'diag',
      'ocaiIntro',
      'ocai',
      'ocai',
      'ocai',
      'ocai',
      'ocai',
      'ocai',
      'review',
    ]);
    const pages = steps.map((s) => s.timePage).filter((p) => p !== null);
    expect(new Set(pages)).toEqual(new Set(Array.from({ length: 14 }, (_, i) => i)));
  });

  it('pilot adds FV before review', () => {
    const kinds = buildSteps('PILOT').map((s) => s.kind);
    expect(kinds.slice(-2)).toEqual(['fv', 'review']);
  });
});

describe('no culture type names in respondent content', () => {
  it('instrument JSON never names Clan/Adhocracy/Market/Hierarchy', () => {
    expect(JSON.stringify(content)).not.toMatch(/\b(Clan|Adhocracy|Market|Hierarchy)\b/);
  });
});
