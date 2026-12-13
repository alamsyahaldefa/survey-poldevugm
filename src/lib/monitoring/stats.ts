// Participation figures for the monitoring page (R-22). Pure: the caller loads rows.
// Days are WIB calendar days (src/lib/time/wib.ts), never UTC days.
import { d9ByD8, demoItems } from '@/lib/instrument';
import { dayRange, wibDayKey } from '@/lib/time/wib';
import type { PopulationRow } from './population';

export interface MonitoringRow {
  submittedAt: Date;
  durationSec: number;
  d8: number | null;
  d9: number | null;
}

export interface UnitLine {
  code: number;
  label: string;
  count: number;
  /** Only when a population file was uploaded. */
  population: number | null;
  /** count ÷ population, 0–1+; null without population or when population is 0. */
  rate: number | null;
}

export interface Monitoring {
  n: number;
  declined: number;
  today: number;
  medianDurationSec: number | null;
  effectivePopulation: { value: number; source: 'units' | 'setting' };
  /** Official responses ÷ effective population; null for pilot data or a population of 0. */
  responseRate: number | null;
  /** Why the rate reads as it does: pilot = not applicable, officialOnly = ALL filter. */
  rateNote: 'pilot' | 'officialOnly' | null;
  daily: { day: string; count: number }[];
  byD8: (UnitLine & { units: UnitLine[] })[];
  /** Responses without a known D8/D9 (should stay 0; schema guarantees both). */
  unknownUnit: number;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const rate = (count: number, population: number | null) => (population ? count / population : null);

export function computeMonitoring(input: {
  rows: MonitoringRow[];
  /** Filter mode; the response rate only makes sense for official responses. */
  mode?: 'OFFICIAL' | 'PILOT' | 'ALL';
  /** Official responses within the filter (needed for mode ALL). */
  officialCount?: number;
  declined: number;
  now: Date;
  population: PopulationRow[];
  totalPopulation: number;
}): Monitoring {
  const { rows, now, population } = input;
  const mode = input.mode ?? 'OFFICIAL';
  const todayKey = wibDayKey(now);
  const days = rows.map((r) => wibDayKey(r.submittedAt));

  const perDay = new Map<string, number>();
  for (const d of days) perDay.set(d, (perDay.get(d) ?? 0) + 1);
  const first = days.reduce<string | null>((a, d) => (a === null || d < a ? d : a), null);
  const last = days.reduce((a, d) => (d > a ? d : a), todayKey);
  const daily = first
    ? dayRange(first, last).map((day) => ({ day, count: perDay.get(day) ?? 0 }))
    : [];

  const hasUnits = population.length > 0;
  const popByD9 = new Map(population.map((p) => [p.d9Code, p.population]));
  const countD9 = new Map<number, number>();
  let unknownUnit = 0;
  for (const r of rows) {
    if (r.d8 === null || r.d9 === null || !d9ByD8.get(r.d8)?.some((u) => u.code === r.d9)) {
      unknownUnit++;
      continue;
    }
    countD9.set(r.d9, (countD9.get(r.d9) ?? 0) + 1);
  }

  const d8Labels = demoItems.find((i) => i.key === 'D8')!.options;
  const byD8 = [...d9ByD8.entries()].map(([d8, units]) => {
    const lines: UnitLine[] = units.map((u) => {
      const count = countD9.get(u.code) ?? 0;
      const pop = hasUnits ? (popByD9.get(u.code) ?? 0) : null;
      return { code: u.code, label: u.label, count, population: pop, rate: rate(count, pop) };
    });
    const count = lines.reduce((a, l) => a + l.count, 0);
    const pop = hasUnits ? lines.reduce((a, l) => a + (l.population ?? 0), 0) : null;
    return {
      code: d8,
      label: d8Labels.find((o) => o.code === d8)?.label ?? `D8 ${d8}`,
      count,
      population: pop,
      rate: rate(count, pop),
      units: lines,
    };
  });

  const unitSum = population.reduce((a, p) => a + p.population, 0);
  const effectivePopulation = hasUnits
    ? { value: unitSum, source: 'units' as const }
    : { value: input.totalPopulation, source: 'setting' as const };

  return {
    n: rows.length,
    declined: input.declined,
    today: days.filter((d) => d === todayKey).length,
    medianDurationSec: median(rows.map((r) => r.durationSec)),
    effectivePopulation,
    responseRate:
      mode === 'PILOT'
        ? null
        : rate(
            mode === 'ALL' ? (input.officialCount ?? 0) : rows.length,
            effectivePopulation.value,
          ),
    rateNote: mode === 'PILOT' ? 'pilot' : mode === 'ALL' ? 'officialOnly' : null,
    daily,
    byD8,
    unknownUnit,
  };
}
