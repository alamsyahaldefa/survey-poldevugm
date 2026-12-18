// Aggregated results (R-23). Pure apart from the server-only scoring import.
// Every block carries its own n and belowThreshold (project rules "Pelaporan").
import 'server-only';
import { a7Item, matrices, multiItems } from '@/lib/instrument';
import type { InstrumentVersion } from '@/lib/instrument/versions';
import { meanAspectScores, meanScores, type Answers, type OcaiScores } from '@/lib/scoring/ocai';
import { A7_SUMMARY, MATRIX_SUMMARY, NEGATIVE_ROWS, type SummaryGroup } from './rules';

export interface Block {
  n: number;
  belowThreshold: boolean;
}
export interface Share {
  code: number;
  label: string;
  count: number;
  /** count ÷ n (0–1); null when n = 0. */
  pct: number | null;
}
export interface SummaryShare {
  label: string;
  pct: number | null;
}
export interface DistRow {
  key: string;
  label: string;
  negative: boolean;
  n: number;
  dist: Share[];
  summary: SummaryShare[];
}
export interface Results extends Block {
  threshold: number;
  version: InstrumentVersion;
  ocai: Block & {
    overall: OcaiScores | null;
    aspects: { aspect: number; title: string; scores: OcaiScores | null }[];
  };
  matrices: (Block & {
    key: string;
    title: string;
    scale: { code: number; label: string }[];
    rows: DistRow[];
  })[];
  a7: Block & { title: string; row: DistRow };
  multi: (Block & { key: string; title: string; ranking: Share[]; others: string[] })[];
}

const ratio = (count: number, n: number) => (n ? count / n : null);
const isCode = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

function distRow(
  answersList: Answers[],
  key: string,
  label: string,
  scale: { code: number; label: string }[],
  groups: SummaryGroup[],
): DistRow {
  const values = answersList.map((a) => a[key]).filter(isCode);
  const n = values.length;
  const count = (codes: readonly number[]) => values.filter((v) => codes.includes(v)).length;
  return {
    key,
    label,
    negative: NEGATIVE_ROWS.has(key),
    n,
    dist: scale.map((s) => ({ ...s, count: count([s.code]), pct: ratio(count([s.code]), n) })),
    summary: groups.map((g) => ({ label: g.label, pct: ratio(count(g.codes), n) })),
  };
}

export function computeResults(
  answersList: Answers[],
  threshold: number,
  version: InstrumentVersion = 'V5',
): Results {
  const block = (n: number): Block => ({ n, belowThreshold: n < threshold });
  const n = answersList.length;

  const ocaiList = answersList; // all OCAI items are required; scoring throws on gaps
  const mats = matrices.map((m) => {
    const rows = m.rows.map((r) =>
      distRow(answersList, r.key, r.label, m.scale, MATRIX_SUMMARY[m.key]),
    );
    const mn = Math.min(...rows.map((r) => r.n));
    return { ...block(mn), key: m.key, title: m.title, scale: m.scale, rows };
  });

  const a7Row = distRow(
    answersList,
    'A7',
    a7Item.prompt ?? a7Item.title,
    a7Item.options,
    A7_SUMMARY,
  );

  const multi = multiItems.map((m) => {
    const answered = answersList
      .map((a) => a[m.key])
      .filter((v): v is number[] => Array.isArray(v));
    const mn = answered.length;
    const ranking = m.options
      .map((o) => {
        const count = answered.filter((sel) => sel.includes(o.code)).length;
        return { code: o.code, label: o.label, count, pct: ratio(count, mn) };
      })
      .sort((a, b) => b.count - a.count || a.code - b.code);
    const others = answersList
      .map((a) => a[`${m.key}_OTHER`])
      .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
      .map((v) => v.trim());
    return { ...block(mn), key: m.key, title: m.title, ranking, others };
  });

  return {
    ...block(n),
    threshold,
    version,
    ocai: {
      ...block(ocaiList.length),
      overall: meanScores(ocaiList, version),
      aspects: meanAspectScores(ocaiList, version),
    },
    matrices: mats,
    a7: { ...block(a7Row.n), title: a7Item.title, row: a7Row },
    multi,
  };
}
