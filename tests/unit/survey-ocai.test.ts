import { describe, expect, it } from 'vitest';
import ui from '../../content/ui_strings.json';
import { buildSteps, OCAI_LETTERS, ocaiKey } from '@/lib/instrument';
import { format } from '@/lib/instrument/ui';
import { stepSchemas } from '@/lib/validation';
import {
  columnTotal,
  ocaiErrors,
  ocaiSumKey,
  parseOcaiInput,
  stepOcaiValue,
  totalStatus,
} from '@/lib/survey/ocai';

const steps = buildSteps('OFFICIAL');
const aspect1 =
  stepSchemas('OFFICIAL')[steps.findIndex((s) => s.kind === 'ocai' && s.aspect === 1)];

/** Simulates typing into the four boxes of each column of aspect 1. */
function typed(cur: string[], pref: string[]) {
  const a: Record<string, unknown> = {};
  OCAI_LETTERS.forEach((l, i) => {
    const c = parseOcaiInput(cur[i]);
    const p = parseOcaiInput(pref[i]);
    if (c !== undefined) a[ocaiKey(1, l, 'CUR')] = c;
    if (p !== undefined) a[ocaiKey(1, l, 'PREF')] = p;
  });
  return a;
}

function stepErrors(a: Record<string, unknown>) {
  const r = aspect1.safeParse(a);
  return r.success ? {} : ocaiErrors(r.error.issues, a);
}

describe('parseOcaiInput', () => {
  it('empty box removes the answer and is never 0', () => {
    expect(parseOcaiInput('')).toBeUndefined();
    expect(parseOcaiInput('  ')).toBeUndefined();
  });
  it('digits become numbers, 0 included', () => {
    expect(parseOcaiInput('0')).toBe(0);
    expect(parseOcaiInput('40')).toBe(40);
    expect(parseOcaiInput('100')).toBe(100);
  });
  it.each(['4.5', '4,5', ',', '-1', 'abc', '1e2', 'e', '+5', '+'])(
    '"%s" stays a string (rejected by schema)',
    (raw) => {
      expect(typeof parseOcaiInput(raw)).toBe('string');
    },
  );
});

describe('columnTotal / totalStatus', () => {
  it('empty boxes are not counted as 0', () => {
    const a = typed(['40', '', '20', ''], ['', '', '', '']);
    expect(columnTotal(a, 1, 'CUR')).toEqual({ total: 60, filled: 2 });
    expect(columnTotal(a, 1, 'PREF')).toEqual({ total: 0, filled: 0 });
  });
  it('invalid text is not added to the total', () => {
    expect(columnTotal(typed(['4.5', '10', '', ''], ['', '', '', '']), 1, 'CUR').total).toBe(10);
  });
  it('85 → "kurang 15", 100 → tepat, 110 → "lebih 10"', () => {
    const text = (n: number) => {
      const { state, diff } = totalStatus(n);
      return format(ui.ocaiTotal[state], { total: n, sisa: diff, lebih: diff });
    };
    expect(text(85)).toBe('85 / 100 — kurang 15');
    expect(text(100)).toBe('100 / 100 — sudah tepat');
    expect(text(110)).toBe('110 / 100 — lebih 10');
    expect(totalStatus(0)).toEqual({ state: 'under', diff: 100 });
  });
});

describe('OCAI step errors', () => {
  it('valid example passes; 0 is valid', () => {
    expect(stepErrors(typed(['40', '10', '20', '30'], ['0', '50', '30', '20']))).toEqual({});
  });
  it('CUR identical to PREF passes with no error', () => {
    expect(stepErrors(typed(['25', '25', '25', '25'], ['25', '25', '25', '25']))).toEqual({});
  });
  it('all empty → every box is ocaiEmpty, no sum errors', () => {
    const e = stepErrors({});
    expect(Object.keys(e)).toHaveLength(8);
    expect(new Set(Object.values(e))).toEqual(new Set(['ocaiEmpty']));
  });
  it('typed non-integer text → ocaiInteger (not "empty")', () => {
    const e = stepErrors(typed(['4.5', '-1', '20', '30'], ['25', '25', '30', '20']));
    expect(e).toEqual({ OCAI_1A_CUR: 'ocaiInteger', OCAI_1B_CUR: 'ocaiInteger' });
  });
  it('> 100 → ocaiInteger', () => {
    expect(stepErrors(typed(['101', '0', '0', '0'], ['25', '25', '30', '20']))).toMatchObject({
      OCAI_1A_CUR: 'ocaiInteger',
    });
  });
  it('wrong sum is reported once per column, on the column key', () => {
    const e = stepErrors(typed(['40', '10', '20', '35'], ['25', '25', '30', '20']));
    expect(e).toEqual({ [ocaiSumKey(1, 'CUR')]: 'ocaiSum' });
    const both = stepErrors(typed(['40', '10', '20', '35'], ['25', '25', '30', '10']));
    expect(both).toEqual({ OCAI_1_CUR: 'ocaiSum', OCAI_1_PREF: 'ocaiSum' });
  });
});

describe('stepOcaiValue (arrow keys)', () => {
  it('moves a whole number by 1 within 0–100', () => {
    expect(stepOcaiValue(40, 1)).toBe(41);
    expect(stepOcaiValue(40, -1)).toBe(39);
    expect(stepOcaiValue(1, -1)).toBe(0);
  });
  it('stops at the bounds', () => {
    expect(stepOcaiValue(100, 1)).toBeUndefined();
    expect(stepOcaiValue(0, -1)).toBeUndefined();
  });
  it('never fills an empty or invalid box', () => {
    expect(stepOcaiValue(undefined, 1)).toBeUndefined();
    expect(stepOcaiValue('', 1)).toBeUndefined();
    expect(stepOcaiValue('4.5', -1)).toBeUndefined();
  });
});
