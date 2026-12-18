import { describe, expect, it } from 'vitest';
import ui from '../../content/ui_strings.json';
import { buildSteps, ocaiKeys } from '@/lib/instrument';
import { answersSchema, responseSchema, stepSchemas, type ErrorCode } from '@/lib/validation';
import { validAnswers, validPayload } from './fixtures';

// ---------- fixtures ----------

// Shared V5 fixtures: OCAI = prototype sample data (independent 1–10 ratings).
function issues(
  schema: {
    safeParse: (v: unknown) => {
      success: boolean;
      error?: { issues: { path: PropertyKey[]; message: string }[] };
    };
  },
  value: unknown,
) {
  const r = schema.safeParse(value);
  return r.success
    ? []
    : r.error!.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
}

const full = answersSchema('OFFICIAL');
const withAnswers = (patch: Record<string, unknown>) => ({ ...validAnswers(), ...patch });
const without = (key: string) => {
  const a = validAnswers();
  delete a[key];
  return a;
};

// ---------- tests ----------

describe('valid response', () => {
  it('official answers pass', () => expect(issues(full, validAnswers())).toEqual([]));
  it('full official payload passes', () =>
    expect(issues(responseSchema, validPayload())).toEqual([]));
  it('full pilot payload passes', () =>
    expect(issues(responseSchema, validPayload('PILOT'))).toEqual([]));
});

describe('required items (no skip, no "not relevant")', () => {
  it.each(['D1', 'D9', 'A1_1', 'A6_5', 'A7', 'A8'])('missing %s is rejected', (key) => {
    expect(issues(full, without(key)).map((i) => i.path)).toContain(key);
  });

  it('missing matrix row reports requiredRow', () => {
    expect(issues(full, without('A3_2'))).toContainEqual({ path: 'A3_2', message: 'requiredRow' });
  });

  it('out-of-range codes are invalid (A2 has a 4-point scale)', () => {
    expect(issues(full, withAnswers({ A2_1: 5 }))).toContainEqual({
      path: 'A2_1',
      message: 'invalid',
    });
    expect(issues(full, withAnswers({ D1: 0 }))).toContainEqual({ path: 'D1', message: 'invalid' });
    expect(issues(full, withAnswers({ D4: '1' }))).toContainEqual({
      path: 'D4',
      message: 'required',
    });
  });

  it('unknown keys are rejected (strict)', () => {
    expect(issues(full, withAnswers({ NAMA: 'x' })).length).toBeGreaterThan(0);
    expect(issues(full, withAnswers({ consent: 1 })).length).toBeGreaterThan(0);
  });
});

describe('D9 must belong to D8', () => {
  it('rejects a unit from another group', () => {
    expect(issues(full, withAnswers({ D8: 2, D9: 105 }))).toContainEqual({
      path: 'D9',
      message: 'd9Mismatch',
    });
  });
  it('rejects a code that is not a unit', () => {
    expect(issues(full, withAnswers({ D8: 4, D9: 405 }))).toContainEqual({
      path: 'D9',
      message: 'invalid',
    });
  });
  it('accepts the last unit of each group', () => {
    for (const [d8, d9] of [
      [1, 115],
      [2, 207],
      [3, 307],
      [4, 404],
    ]) {
      expect(issues(full, withAnswers({ D8: d8, D9: d9 }))).toEqual([]);
    }
  });
});

describe('A8–A10 multiple choice', () => {
  it('0 selections → minSelect', () => {
    expect(issues(full, withAnswers({ A9: [] }))).toContainEqual({
      path: 'A9',
      message: 'minSelect',
    });
  });
  it('4 selections → maxSelect', () => {
    expect(issues(full, withAnswers({ A10: [1, 2, 3, 4] }))).toContainEqual({
      path: 'A10',
      message: 'maxSelect',
    });
  });
  it('duplicates are invalid', () => {
    expect(issues(full, withAnswers({ A10: [2, 2] }))).toContainEqual({
      path: 'A10',
      message: 'invalid',
    });
  });
  it('exclusive "Tidak ada" must be alone (A8 code 11, A9/A10 code 13)', () => {
    expect(issues(full, withAnswers({ A9: [13, 1] }))).toContainEqual({
      path: 'A9',
      message: 'exclusiveAlone',
    });
    expect(issues(full, withAnswers({ A8: [11], A8_OTHER: undefined }))).toEqual([]);
  });
  it('Lainnya without text → otherRequired; whitespace counts as empty', () => {
    expect(issues(full, withAnswers({ A8: [12], A8_OTHER: undefined }))).toContainEqual({
      path: 'A8_OTHER',
      message: 'otherRequired',
    });
    expect(issues(full, withAnswers({ A8: [12], A8_OTHER: '   ' }))).toContainEqual({
      path: 'A8_OTHER',
      message: 'otherRequired',
    });
  });
  it('Lainnya text > 300 characters → otherTooLong; exactly 300 is fine', () => {
    expect(issues(full, withAnswers({ A8_OTHER: 'x'.repeat(301) }))).toContainEqual({
      path: 'A8_OTHER',
      message: 'otherTooLong',
    });
    expect(issues(full, withAnswers({ A8_OTHER: 'x'.repeat(300) }))).toEqual([]);
  });
  it('text without choosing Lainnya → otherNotAllowed', () => {
    expect(issues(full, withAnswers({ A10_OTHER: 'x' }))).toContainEqual({
      path: 'A10_OTHER',
      message: 'otherNotAllowed',
    });
  });
});

describe('OCAI V5 (independent 1–10)', () => {
  it('48 keys OCAI_{1..6}{A..D}_{EKS,EXP}', () => {
    expect(ocaiKeys).toHaveLength(48);
    expect(ocaiKeys.slice(0, 2)).toEqual(['OCAI_1A_EKS', 'OCAI_1A_EXP']);
    expect(ocaiKeys.at(-1)).toBe('OCAI_6D_EXP');
  });
  it('1 and 10 are valid; no sum rule', () => {
    const a = withAnswers({ OCAI_1A_EKS: 1, OCAI_1B_EKS: 10, OCAI_1C_EKS: 10, OCAI_1D_EKS: 10 });
    expect(issues(full, a)).toEqual([]);
  });
  it('empty string is not a rating → ocaiEmpty', () => {
    expect(issues(full, withAnswers({ OCAI_2C_EXP: '' }))).toContainEqual({
      path: 'OCAI_2C_EXP',
      message: 'ocaiEmpty',
    });
  });
  it('missing (unrated) → ocaiEmpty, never defaulted to 5', () => {
    expect(issues(full, without('OCAI_6D_EKS'))).toEqual([
      { path: 'OCAI_6D_EKS', message: 'ocaiEmpty' },
    ]);
  });
  it('numeric strings are not coerced', () => {
    expect(issues(full, withAnswers({ OCAI_1A_EKS: '7' }))).toContainEqual({
      path: 'OCAI_1A_EKS',
      message: 'ocaiEmpty',
    });
  });
  it.each([
    ['0', 0],
    ['decimal', 1.5],
    ['negative', -1],
    ['over 10', 11],
  ])('%s → ocaiInteger', (_label, v) => {
    expect(issues(full, withAnswers({ OCAI_3B_EKS: v }))).toContainEqual({
      path: 'OCAI_3B_EKS',
      message: 'ocaiInteger',
    });
  });
  it('EKS identical to EXP is valid with no issue', () => {
    const a = validAnswers();
    for (const k of ocaiKeys.filter((k) => k.endsWith('_EXP'))) a[k] = a[k.replace('_EXP', '_EKS')];
    expect(issues(full, a)).toEqual([]);
  });
  it('V4 keys (_CUR/_PREF) are rejected by the V5 schema', () => {
    const a = validAnswers();
    a.OCAI_1A_CUR = 40;
    expect(full.safeParse(a).success).toBe(false); // strict: unknown key
  });
});

describe('step schemas (client)', () => {
  const steps = buildSteps('OFFICIAL');
  const schemas = stepSchemas('OFFICIAL');

  it('one schema per step', () => expect(schemas).toHaveLength(steps.length));

  it('a step only checks its own keys (whole draft can be passed)', () => {
    const demo = schemas[steps.findIndex((s) => s.kind === 'demo')];
    const draft = { ...validAnswers(), OCAI_1A_EKS: '' };
    expect(issues(demo, draft)).toEqual([]);
  });

  it('the OCAI step for aspect 2 rejects an empty aspect-2 cell only', () => {
    const idx = steps.findIndex((s) => s.kind === 'ocai' && s.aspect === 2);
    expect(issues(schemas[idx], withAnswers({ OCAI_2A_EKS: '', OCAI_3A_EKS: '' }))).toEqual([
      { path: 'OCAI_2A_EKS', message: 'ocaiEmpty' },
    ]);
  });

  it('every step together accepts a complete draft', () => {
    for (const s of schemas) expect(issues(s, validAnswers())).toEqual([]);
  });
});

describe('payload envelope', () => {
  it('pilot answers are required in PILOT and forbidden in OFFICIAL', () => {
    const pilot = validPayload('PILOT');
    delete (pilot.answers as Record<string, unknown>).FV2;
    expect(issues(responseSchema, pilot).map((i) => i.path)).toContain('answers.FV2');
    const official = validPayload();
    (official.answers as Record<string, unknown>).FV1 = 4;
    expect(issues(responseSchema, official).length).toBeGreaterThan(0);
  });
  it('honeypot must be empty', () => {
    expect(
      issues(responseSchema, { ...validPayload(), website: 'http://spam' }).map((i) => i.path),
    ).toContain('website');
  });
  it('rejects wrong instrument version, bad uuid, unknown mode and extra fields', () => {
    expect(
      issues(responseSchema, { ...validPayload(), instrumentVersion: 'V4' }).length,
    ).toBeGreaterThan(0);
    expect(
      issues(responseSchema, { ...validPayload(), submissionId: 'abc' }).length,
    ).toBeGreaterThan(0);
    expect(issues(responseSchema, { ...validPayload(), mode: 'TEST' }).length).toBeGreaterThan(0);
    expect(issues(responseSchema, { ...validPayload(), durationSec: 5 }).length).toBeGreaterThan(0);
  });
  it('pageTimes must have TIME_PAGE 0–13 as non-negative integers', () => {
    const p = validPayload();
    delete (p.pageTimes as Record<string, number>)['13'];
    expect(issues(responseSchema, p).length).toBeGreaterThan(0);
    expect(
      issues(responseSchema, {
        ...validPayload(),
        pageTimes: { ...(validPayload().pageTimes as Record<string, number>), '3': -1 },
      }).length,
    ).toBeGreaterThan(0);
  });
  it('optionOrder, when present, must be a permutation per item', () => {
    const order = {
      A8: Array.from({ length: 12 }, (_, i) => i + 1),
      A9: [...Array.from({ length: 12 }, (_, i) => 12 - i), 13, 14],
      A10: Array.from({ length: 14 }, (_, i) => i + 1),
    };
    expect(issues(responseSchema, { ...validPayload(), optionOrder: order })).toEqual([]);
    expect(
      issues(responseSchema, {
        ...validPayload(),
        optionOrder: { ...order, A8: [...order.A8.slice(0, 11), 1] },
      }).length,
    ).toBeGreaterThan(0);
    // R-08: "Tidak ada" (13) and "Lainnya" (14) must stay last.
    expect(
      issues(responseSchema, {
        ...validPayload(),
        optionOrder: { ...order, A9: Array.from({ length: 14 }, (_, i) => 14 - i) },
      }).length,
    ).toBeGreaterThan(0);
  });
});

describe('error codes map to UI text', () => {
  const codes: ErrorCode[] = [
    'required',
    'requiredRow',
    'invalid',
    'd9Mismatch',
    'minSelect',
    'maxSelect',
    'exclusiveAlone',
    'otherRequired',
    'otherNotAllowed',
    'otherTooLong',
    'ocaiEmpty',
    'ocaiInteger',
  ];
  it.each(codes)('%s exists in ui_strings.errors', (c) => {
    expect((ui.errors as Record<string, string>)[c]).toBeTruthy();
  });
});
