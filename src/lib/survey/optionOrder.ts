// A8–A10 option order (R-08, PRD §13 #4): substantive options shuffled only when
// randomizeA8A10 is on; "Tidak ada … (pilihan tunggal)" and "Lainnya" always last.
// Answer codes never change: they stay the 1-based position in kuesioner_v4.json.
import { multiItems, type MultiItem } from '@/lib/instrument';

export type OptionOrder = Record<string, number[]>;

/** Fisher–Yates over the substantive codes; `random` is injectable for tests. */
export function makeOptionOrder(random: () => number = Math.random): OptionOrder {
  return Object.fromEntries(
    multiItems.map((item) => {
      const codes = item.options
        .map((o) => o.code)
        .filter((c) => c !== item.exclusiveCode && c !== item.otherCode);
      for (let i = codes.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [codes[i], codes[j]] = [codes[j], codes[i]];
      }
      return [item.key, [...codes, item.exclusiveCode, item.otherCode]];
    }),
  );
}

/** A permutation of the item's codes ending with the exclusive option, then "Lainnya". */
export function isValidItemOrder(item: MultiItem, order: unknown): order is number[] {
  if (!Array.isArray(order) || order.length !== item.options.length) return false;
  if (!order.every((c) => Number.isInteger(c) && c >= 1 && c <= item.options.length)) return false;
  if (new Set(order).size !== order.length) return false;
  return order.at(-2) === item.exclusiveCode && order.at(-1) === item.otherCode;
}

export function isValidOptionOrder(o: unknown): o is OptionOrder {
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return false;
  const rec = o as Record<string, unknown>;
  return (
    Object.keys(rec).length === multiItems.length &&
    multiItems.every((item) => isValidItemOrder(item, rec[item.key]))
  );
}

/** Options in display order (labels/codes untouched). */
export function orderedOptions(item: MultiItem, order: number[] | undefined) {
  if (!order) return item.options;
  return order.map((code) => item.options[code - 1]);
}
