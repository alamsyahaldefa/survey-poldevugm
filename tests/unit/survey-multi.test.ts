import { describe, expect, it } from 'vitest';
import { multiItems } from '@/lib/instrument';
import { toggleMulti } from '@/lib/survey/multi';
import { reducer, initialState } from '@/lib/survey/machine';

describe.each(multiItems)('toggleMulti $key (R-08)', (item) => {
  const ex = item.exclusiveCode;
  const other = item.otherCode;

  it('adds and removes a choice', () => {
    expect(toggleMulti(item, [], 1).value).toEqual([1]);
    expect(toggleMulti(item, [1, 2], 1).value).toEqual([2]);
  });

  it('refuses a 4th choice with maxSelect and keeps the 3', () => {
    expect(toggleMulti(item, [1, 2, 3], 4)).toEqual({ value: [1, 2, 3], error: 'maxSelect' });
  });

  it('exclusive option replaces all others', () => {
    expect(toggleMulti(item, [1, 2, 3], ex).value).toEqual([ex]);
  });

  it('another option removes the exclusive one', () => {
    expect(toggleMulti(item, [ex], 2).value).toEqual([2]);
  });

  it('"Lainnya" counts toward the maximum', () => {
    expect(toggleMulti(item, [1, 2], other).value).toEqual([1, 2, other]);
    expect(toggleMulti(item, [1, 2, other], 3).error).toBe('maxSelect');
  });
});

describe('reducer unset / fieldError', () => {
  it('unset removes the answer and its error', () => {
    let s = reducer(initialState('OFFICIAL', 0), { type: 'answer', key: 'A8_OTHER', value: 'x' });
    s = reducer(s, { type: 'fieldError', key: 'A8_OTHER', code: 'otherRequired' });
    s = reducer(s, { type: 'unset', key: 'A8_OTHER' });
    expect(s.answers).toEqual({});
    expect(s.errors).toEqual({});
  });

  it('fieldError adds one error without touching others', () => {
    let s = reducer(initialState('OFFICIAL', 0), { type: 'errors', errors: { A9: 'minSelect' } });
    s = reducer(s, { type: 'fieldError', key: 'A8', code: 'maxSelect' });
    expect(s.errors).toEqual({ A9: 'minSelect', A8: 'maxSelect' });
  });
});
