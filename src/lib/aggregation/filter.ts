// Results filter (R-23): mode + one code per demographic D1–D9 (decision 2026-12-13:
// one value per dimension, dimensions combined with AND). Excluded responses are always
// left out of aggregates (R-24). Codes are checked against the instrument loader.
import { d9ByD8, DEMO_KEYS, demoItems, isD9OfD8 } from '@/lib/instrument';
import { parseVersion, type InstrumentVersion } from '@/lib/instrument/versions';

export const DEMO_FILTER_KEYS = [...DEMO_KEYS, 'D9'] as const;
export type DemoFilterKey = (typeof DEMO_FILTER_KEYS)[number];
export type ResultsMode = 'OFFICIAL' | 'PILOT' | 'ALL';

export interface ResultsFilter {
  mode: ResultsMode;
  /** One instrument version per view; V4 and V5 are never aggregated together. */
  version: InstrumentVersion;
  demo: Partial<Record<DemoFilterKey, number>>;
  /** D9 was given but does not belong to the chosen D8, so it was ignored. */
  d9Ignored: boolean;
}

const validCodes: Record<DemoFilterKey, Set<number>> = Object.fromEntries([
  ...demoItems.map((i) => [i.key, new Set(i.options.map((o) => o.code))]),
  ['D9', new Set([...d9ByD8.values()].flat().map((u) => u.code))],
]) as Record<DemoFilterKey, Set<number>>;

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseResultsFilter(params: Params): ResultsFilter {
  const m = one(params.mode);
  const mode: ResultsMode = m === 'PILOT' || m === 'ALL' ? m : 'OFFICIAL';
  const demo: ResultsFilter['demo'] = {};
  for (const key of DEMO_FILTER_KEYS) {
    const raw = one(params[key]);
    if (!raw || !/^\d+$/.test(raw)) continue;
    const code = Number(raw);
    if (validCodes[key].has(code)) demo[key] = code;
  }
  let d9Ignored = false;
  if (demo.D9 !== undefined && demo.D8 !== undefined && !isD9OfD8(demo.D8, demo.D9)) {
    delete demo.D9;
    d9Ignored = true;
  }
  return { mode, version: parseVersion(params.version), demo, d9Ignored };
}

/** Keeps answers matching every chosen demographic code. */
export function applyDemoFilter<T extends Record<string, unknown>>(
  answersList: T[],
  demo: ResultsFilter['demo'],
): T[] {
  const entries = Object.entries(demo) as [DemoFilterKey, number][];
  return answersList.filter((a) => entries.every(([k, v]) => a[k] === v));
}
