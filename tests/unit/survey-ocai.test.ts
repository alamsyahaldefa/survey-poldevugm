import { describe, expect, it } from 'vitest';
import { buildSteps, OCAI_LETTERS, ocaiKey } from '@/lib/instrument';
import {
  aspectFilled,
  aspectKeys,
  isRated,
  isRatingGesture,
  ocaiErrors,
  sliderKey,
  TAP_SLOP,
  totalFilled,
  valueAt,
} from '@/lib/survey/ocai';
import { stepSchemas } from '@/lib/validation';
import { validAnswers } from './fixtures';

const steps = buildSteps('OFFICIAL');
const aspect1 =
  stepSchemas('OFFICIAL')[steps.findIndex((s) => s.kind === 'ocai' && s.aspect === 1)];

function stepErrors(a: Record<string, unknown>) {
  const r = aspect1.safeParse(a);
  return r.success ? {} : ocaiErrors(r.error.issues, a);
}

function aspect1With(values: Record<string, unknown>) {
  const a: Record<string, unknown> = {};
  OCAI_LETTERS.forEach((l) => {
    a[ocaiKey(1, l, 'EKS')] = 6;
    a[ocaiKey(1, l, 'EXP')] = 8;
  });
  return { ...a, ...values };
}

describe('isRated', () => {
  it('whole numbers 1–10 only', () => {
    for (const v of [1, 5, 10]) expect(isRated(v)).toBe(true);
    for (const v of [0, 11, 5.5, '5', undefined, null, NaN]) expect(isRated(v)).toBe(false);
  });
});

describe('counters', () => {
  it('aspect keys in visual order (A EKS, A EXP, B EKS, …)', () => {
    expect(aspectKeys(2).slice(0, 3)).toEqual(['OCAI_2A_EKS', 'OCAI_2A_EXP', 'OCAI_2B_EKS']);
    expect(aspectKeys(2)).toHaveLength(8);
  });
  it('x/8 per aspect and x of 48 in total; unrated is not counted', () => {
    expect(aspectFilled({}, 1)).toBe(0);
    expect(aspectFilled({ OCAI_1A_EKS: 3, OCAI_1A_EXP: undefined, OCAI_1B_EKS: 0 }, 1)).toBe(1);
    expect(totalFilled(validAnswers())).toBe(48);
    expect(totalFilled({ OCAI_6D_EXP: 10, OCAI_1A_EKS: 1 })).toBe(2);
  });
});

describe('sliderKey (keyboard)', () => {
  it('from unrated: End = 10, every other key = 1 (never the middle)', () => {
    expect(sliderKey(undefined, 'End')).toBe(10);
    for (const k of [
      'ArrowUp',
      'ArrowRight',
      'ArrowDown',
      'ArrowLeft',
      'PageUp',
      'PageDown',
      'Home',
    ]) {
      expect(sliderKey(undefined, k)).toBe(1);
    }
  });
  it('rated: arrows ±1, PageUp/PageDown ±2, Home/End, clamped', () => {
    expect(sliderKey(5, 'ArrowUp')).toBe(6);
    expect(sliderKey(5, 'ArrowRight')).toBe(6);
    expect(sliderKey(5, 'ArrowDown')).toBe(4);
    expect(sliderKey(5, 'ArrowLeft')).toBe(4);
    expect(sliderKey(5, 'PageUp')).toBe(7);
    expect(sliderKey(5, 'PageDown')).toBe(3);
    expect(sliderKey(5, 'Home')).toBe(1);
    expect(sliderKey(5, 'End')).toBe(10);
    expect(sliderKey(10, 'ArrowUp')).toBe(10);
    expect(sliderKey(1, 'PageDown')).toBe(1);
  });
  it('other keys are not slider keys', () => {
    expect(sliderKey(5, 'Tab')).toBeUndefined();
    expect(sliderKey(undefined, 'Enter')).toBeUndefined();
    expect(sliderKey(undefined, ' ')).toBeUndefined();
  });
});

describe('pointer → value', () => {
  it('maps the track to 1–10 at the nearest step', () => {
    expect(valueAt(0, 0, 900)).toBe(1);
    expect(valueAt(900, 0, 900)).toBe(10);
    expect(valueAt(450, 0, 900)).toBe(6); // 1 + 0.5 × 9 = 5.5 → 6
    expect(valueAt(-50, 0, 900)).toBe(1);
    expect(valueAt(2000, 0, 900)).toBe(10);
    expect(valueAt(10, 0, 0)).toBe(1);
  });
  it('tap and horizontal drag rate; a vertical move is a scroll', () => {
    expect(isRatingGesture(0, 0)).toBe(true);
    expect(isRatingGesture(TAP_SLOP - 1, TAP_SLOP - 1)).toBe(true);
    expect(isRatingGesture(30, 5)).toBe(true);
    expect(isRatingGesture(3, 40)).toBe(false);
    expect(isRatingGesture(20, 25)).toBe(false);
  });
});

describe('OCAI V5 step errors', () => {
  it('8 ratings pass; EKS = EXP passes with no warning', () => {
    expect(stepErrors(aspect1With({}))).toEqual({});
    const same = aspect1With({});
    OCAI_LETTERS.forEach((l) => (same[ocaiKey(1, l, 'EXP')] = same[ocaiKey(1, l, 'EKS')]));
    expect(stepErrors(same)).toEqual({});
  });
  it('no sum rule: any 1–10 values are fine', () => {
    const all10 = aspect1With({});
    for (const k of aspectKeys(1)) all10[k] = 10;
    expect(stepErrors(all10)).toEqual({});
  });
  it('all unrated → 8 × ocaiEmpty', () => {
    const e = stepErrors({});
    expect(Object.keys(e)).toEqual(aspectKeys(1));
    expect(new Set(Object.values(e))).toEqual(new Set(['ocaiEmpty']));
  });
  it('one unrated → only that slider', () => {
    const a = aspect1With({});
    delete a.OCAI_1C_EXP;
    expect(stepErrors(a)).toEqual({ OCAI_1C_EXP: 'ocaiEmpty' });
  });
  it('0, 11, 5.5 and "7" → ocaiInteger (present but invalid; never coerced)', () => {
    const e = stepErrors(
      aspect1With({ OCAI_1A_EKS: 0, OCAI_1B_EKS: 11, OCAI_1C_EKS: 5.5, OCAI_1D_EKS: '7' }),
    );
    expect(e).toEqual({
      OCAI_1A_EKS: 'ocaiInteger',
      OCAI_1B_EKS: 'ocaiInteger',
      OCAI_1C_EKS: 'ocaiInteger',
      OCAI_1D_EKS: 'ocaiInteger',
    });
  });
});
