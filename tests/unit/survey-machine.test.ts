import { describe, expect, it } from 'vitest';
import { stepSchemas } from '@/lib/validation';
import {
  initialState,
  issuesToErrors,
  pageTimesSeconds,
  reducer,
  type SurveyState,
} from '@/lib/survey/machine';

const start = () => initialState('OFFICIAL', 0);

describe('survey state machine', () => {
  it('changing D8 empties D9 and its error (R-05)', () => {
    let s: SurveyState = start();
    s = reducer(s, { type: 'answer', key: 'D8', value: 1 });
    s = reducer(s, { type: 'answer', key: 'D9', value: 105 });
    s = reducer(s, { type: 'errors', errors: { D9: 'd9Mismatch' } });
    s = reducer(s, { type: 'answer', key: 'D8', value: 2 });
    expect(s.answers).toEqual({ D8: 2 });
    expect(s.errors).toEqual({});
  });

  it('re-selecting the same D8 keeps D9', () => {
    let s = reducer(start(), { type: 'answer', key: 'D8', value: 1 });
    s = reducer(s, { type: 'answer', key: 'D9', value: 105 });
    s = reducer(s, { type: 'answer', key: 'D8', value: 1 });
    expect(s.answers.D9).toBe(105);
  });

  it('answering clears only that item error', () => {
    let s = reducer(start(), { type: 'errors', errors: { D1: 'required', D2: 'required' } });
    s = reducer(s, { type: 'answer', key: 'D1', value: 1 });
    expect(s.errors).toEqual({ D2: 'required' });
  });

  it('records active time per TIME_PAGE and pauses while hidden (R-14)', () => {
    let s = start();
    s = reducer(s, { type: 'goto', step: 1, now: 30_000 }); // page 0: 30 s
    s = reducer(s, { type: 'pause', now: 40_000 }); // page 1: 10 s
    s = reducer(s, { type: 'resume', now: 100_000 }); // hidden 60 s not counted
    s = reducer(s, { type: 'goto', step: 0, now: 105_000 }); // page 1: +5 s
    s = reducer(s, { type: 'goto', step: 1, now: 107_000 }); // page 0: +2 s
    const times = pageTimesSeconds(s, 110_000, 14); // page 1: +3 s still running
    expect(times['0']).toBe(32);
    expect(times['1']).toBe(18);
    expect(Object.keys(times)).toHaveLength(14);
  });

  it('starts paused when created without a clock (prerender)', () => {
    let s = initialState('OFFICIAL', null);
    expect(pageTimesSeconds(s, 9_000, 14)['0']).toBe(0);
    s = reducer(s, { type: 'resume', now: 10_000 });
    expect(pageTimesSeconds(s, 15_000, 14)['0']).toBe(5);
  });

  it('OCAI intro time goes to TIME_PAGE_7', () => {
    let s = start();
    const introIdx = s.steps.findIndex((x) => x.kind === 'ocaiIntro');
    s = reducer(s, { type: 'goto', step: introIdx, now: 0 });
    s = reducer(s, { type: 'goto', step: introIdx + 1, now: 4_000 });
    expect(pageTimesSeconds(s, 6_000, 14)['7']).toBe(6);
  });

  it('goto ignores out-of-range steps and clears errors', () => {
    let s = reducer(start(), { type: 'errors', errors: { consent: 'required' } });
    expect(reducer(s, { type: 'goto', step: -1, now: 1 })).toBe(s);
    s = reducer(s, { type: 'goto', step: 1, now: 1 });
    expect(s.errors).toEqual({});
  });

  it('decline drops answers and stops the clock (R-01)', () => {
    let s = reducer(start(), { type: 'answer', key: 'D1', value: 1 });
    s = reducer(s, { type: 'decline', now: 5_000 });
    expect(s.phase).toBe('DECLINED');
    expect(s.answers).toEqual({});
    expect(reducer(s, { type: 'resume', now: 6_000 }).runningSince).toBeNull();
  });

  it('done stops the clock and keeps the answers sent (R-12)', () => {
    let s = reducer(start(), { type: 'answer', key: 'D1', value: 1 });
    s = reducer(s, { type: 'done', now: 5_000 });
    expect(s.phase).toBe('DONE');
    expect(s.runningSince).toBeNull();
    expect(reducer(s, { type: 'resume', now: 6_000 }).runningSince).toBeNull();
  });

  it('maps step issues to one error per item', () => {
    const result = stepSchemas('OFFICIAL')[1].safeParse({
      D1: 1,
      D3: 1,
      D4: 1,
      D5: 1,
      D6: 1,
      D7: 1,
      D8: 1,
      D9: 201,
    });
    expect(result.success).toBe(false);
    const errors = issuesToErrors(result.error!.issues);
    expect(errors.D2).toBe('required');
    expect(errors.D1).toBeUndefined();
  });

  it('reports D9 not belonging to D8 once the rest is valid', () => {
    const answers = { D1: 1, D2: 1, D3: 1, D4: 1, D5: 1, D6: 1, D7: 1, D8: 1, D9: 201 };
    const result = stepSchemas('OFFICIAL')[1].safeParse(answers);
    expect(issuesToErrors(result.error!.issues)).toEqual({ D9: 'd9Mismatch' });
  });
});
