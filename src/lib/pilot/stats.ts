// Pilot evaluation (todo "Pilot", R-16): face validity FV1–FV3, FV_NOTE notes, duration
// quartiles, consent declines vs responses, and the anchoring check (number of OCAI aspects
// whose Aktual column equals the Harapan column, 0–6, per respondent). Pure: no DB.
import { fvItems } from '@/lib/instrument';
import { ocaiSame } from '@/lib/scoring/flags';
import type { Answers } from '@/lib/scoring/ocai';

export interface PilotRow {
  id: string;
  submittedAt: Date;
  durationSec: number;
  answers: Answers;
}

export interface Share {
  code: number;
  label: string;
  count: number;
  pct: number | null;
}

export interface PilotStats {
  n: number;
  threshold: number;
  fv: { key: string; title: string; n: number; dist: Share[] }[];
  notes: { submittedAt: Date; text: string }[];
  duration: {
    n: number;
    p25: number | null;
    median: number | null;
    p75: number | null;
    min: number | null;
    max: number | null;
    /** Share within the 16–25 minute target (PRD pilot). */
    inTarget: number | null;
  };
  consent: { declines: number; responses: number; declineRate: number | null };
  /** Estimate: starts can be counted twice (discarded draft, other browser), see the page note. */
  funnel: { starts: number; completed: number; dropout: number; dropoutRate: number | null };
  anchoring: {
    n: number;
    dist: Share[]; // code 0..6 = number of aspects with Aktual = Harapan
    /** Σ identical aspects ÷ (6 × n). */
    aspectShare: number | null;
    /** Respondents with at least one identical aspect ÷ n. */
    anyShare: number | null;
  };
}

const ratio = (a: number, b: number) => (b > 0 ? a / b : null);

/** Quantile with linear interpolation between order statistics (type 7, as Excel QUARTILE.INC). */
export function quantile(sorted: number[], q: number): number | null {
  if (sorted.length === 0) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export const TARGET_MIN_SEC = 16 * 60;
export const TARGET_MAX_SEC = 25 * 60;

export interface PilotCounts {
  declines: number;
  starts: number;
  /** All submitted pilot responses, excluded ones included (they did finish). */
  completed: number;
}

export function computePilot(rows: PilotRow[], counts: PilotCounts, threshold: number): PilotStats {
  const { declines } = counts;
  const n = rows.length;
  const fv = fvItems.map((item) => {
    const values = rows
      .map((r) => r.answers[item.key])
      .filter((v): v is number => typeof v === 'number');
    return {
      key: item.key,
      title: item.title,
      n: values.length,
      dist: item.options.map((o) => {
        const count = values.filter((v) => v === o.code).length;
        return { code: o.code, label: o.label, count, pct: ratio(count, values.length) };
      }),
    };
  });

  const notes = rows
    .map((r) => ({ submittedAt: r.submittedAt, text: r.answers.FV_NOTE }))
    .filter(
      (x): x is { submittedAt: Date; text: string } =>
        typeof x.text === 'string' && x.text.trim() !== '',
    )
    .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());

  const secs = rows.map((r) => r.durationSec).sort((a, b) => a - b);
  const inTarget = secs.filter((s) => s >= TARGET_MIN_SEC && s <= TARGET_MAX_SEC).length;

  const same = rows.map((r) => ocaiSame(r.answers));
  const sameTotal = same.reduce((a, b) => a + b, 0);

  return {
    n,
    threshold,
    fv,
    notes,
    duration: {
      n,
      p25: quantile(secs, 0.25),
      median: quantile(secs, 0.5),
      p75: quantile(secs, 0.75),
      min: secs[0] ?? null,
      max: secs.at(-1) ?? null,
      inTarget: ratio(inTarget, n),
    },
    consent: { declines, responses: n, declineRate: ratio(declines, declines + n) },
    funnel: {
      starts: counts.starts,
      completed: counts.completed,
      dropout: Math.max(0, counts.starts - counts.completed),
      dropoutRate: ratio(Math.max(0, counts.starts - counts.completed), counts.starts),
    },
    anchoring: {
      n,
      dist: [0, 1, 2, 3, 4, 5, 6].map((k) => {
        const count = same.filter((s) => s === k).length;
        return { code: k, label: `${k} aspek`, count, pct: ratio(count, n) };
      }),
      aspectShare: ratio(sameTotal, 6 * n),
      anyShare: ratio(same.filter((s) => s > 0).length, n),
    },
  };
}

/** Pilot CSV: one row per pilot response. No IP/UA, no other answers (full data: main export). */
export const PILOT_CSV_HEADER = [
  'ID',
  'WAKTU',
  'DURATION_SEC',
  'FV1',
  'FV2',
  'FV3',
  'FV_NOTE',
  'OCAI_SAME',
];

export function pilotCsvRows(
  rows: PilotRow[],
  wibIso: (d: Date) => string,
): (string | number | null)[][] {
  return rows.map((r) => {
    const fvCode = (k: string) =>
      typeof r.answers[k] === 'number' ? (r.answers[k] as number) : null;
    const note = r.answers.FV_NOTE;
    return [
      r.id,
      wibIso(r.submittedAt),
      r.durationSec,
      fvCode('FV1'),
      fvCode('FV2'),
      fvCode('FV3'),
      typeof note === 'string' && note !== '' ? note : null,
      ocaiSame(r.answers),
    ];
  });
}
