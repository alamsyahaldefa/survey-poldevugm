import { describe, expect, it } from 'vitest';
import { multiItems } from '@/lib/instrument';
import { isValidOptionOrder, makeOptionOrder, orderedOptions } from '@/lib/survey/optionOrder';
import { parseDraft } from '@/lib/survey/draft';
import { initialState, reducer } from '@/lib/survey/machine';
import { responseSchema } from '@/lib/validation';
import { validPayload } from './fixtures';

/** Deterministic generator for reproducible shuffles. */
function seeded(seed: number) {
  return () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
}

describe('A8–A10 option order (R-08)', () => {
  it.each([1, 2, 3, 42, 999])('seed %i: permutation, Tidak ada + Lainnya last', (seed) => {
    const order = makeOptionOrder(seeded(seed));
    expect(Object.keys(order)).toEqual(['A8', 'A9', 'A10']);
    for (const item of multiItems) {
      const o = order[item.key];
      expect([...o].sort((a, b) => a - b)).toEqual(item.options.map((x) => x.code));
      expect(o.slice(-2)).toEqual([item.exclusiveCode, item.otherCode]);
    }
    expect(isValidOptionOrder(order)).toBe(true);
  });

  it('actually shuffles substantive options', () => {
    const orders = [1, 2, 3, 4, 5].map((s) => makeOptionOrder(seeded(s)).A9.join());
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it('display order changes, codes and labels do not', () => {
    const item = multiItems[0];
    const order = makeOptionOrder(seeded(7))[item.key];
    const shown = orderedOptions(item, order);
    expect(shown.map((o) => o.code)).toEqual(order);
    for (const o of shown) expect(item.options[o.code - 1].label).toBe(o.label);
    expect(orderedOptions(item, undefined)).toBe(item.options);
  });

  it('rejects orders that move Tidak ada/Lainnya or are not permutations', () => {
    const good = makeOptionOrder(seeded(5));
    expect(isValidOptionOrder({ ...good, A8: [...good.A8].reverse() })).toBe(false);
    expect(isValidOptionOrder({ ...good, A8: good.A8.slice(1) })).toBe(false);
    expect(isValidOptionOrder({ A8: good.A8 })).toBe(false);
    expect(isValidOptionOrder(null)).toBe(false);
  });

  it('server accepts a generated order in the payload', () => {
    const r = responseSchema.safeParse({
      ...validPayload(),
      optionOrder: makeOptionOrder(seeded(9)),
    });
    expect(r.success).toBe(true);
  });

  it('draft keeps a valid order and drops an invalid one', () => {
    const order = makeOptionOrder(seeded(11));
    const base = {
      schema: 1,
      instrumentVersion: 'V4',
      submissionId: 'x',
      consent: 1,
      step: 5,
      answers: {},
      pageTimes: {},
    };
    const ok = parseDraft(JSON.stringify({ ...base, optionOrder: order }), 'V4', 14);
    expect(ok.kind === 'ok' && ok.draft.optionOrder).toEqual(order);
    const bad = parseDraft(JSON.stringify({ ...base, optionOrder: { A8: [1] } }), 'V4', 14);
    expect(bad.kind === 'ok' && bad.draft.optionOrder).toBeNull();
  });

  it('reducer never reshuffles once set', () => {
    const a = makeOptionOrder(seeded(1));
    const b = makeOptionOrder(seeded(2));
    let s = reducer(initialState('OFFICIAL', 0), { type: 'optionOrder', order: a });
    s = reducer(s, { type: 'optionOrder', order: b });
    expect(s.optionOrder).toBe(a);
  });
});
