// OCAI scores (project rules "Skor OCAI", arch §9). Server only: the single place that turns
// OCAI answers into culture-type scores. Full precision; round only when shown/exported.
import 'server-only';
import {
  OCAI_COLUMNS,
  OCAI_LETTERS,
  ocaiAspects,
  ocaiKey,
  type OcaiColumn,
} from '@/lib/instrument';
import { OCAI_TYPES, TYPE_BY_LETTER, type OcaiType } from './types';

export type Answers = Record<string, unknown>;
export type TypeValues = Record<OcaiType, number>;
export interface OcaiScores {
  CUR: TypeValues;
  PREF: TypeValues;
  /** PREF − CUR */
  GAP: TypeValues;
}

const zero = (): TypeValues => ({ Clan: 0, Adhocracy: 0, Market: 0, Hierarchy: 0 });

function num(answers: Answers, key: string): number {
  const v = answers[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Missing OCAI value ${key}`);
  return v;
}

function withGap(CUR: TypeValues, PREF: TypeValues): OcaiScores {
  const GAP = zero();
  for (const t of OCAI_TYPES) GAP[t] = PREF[t] - CUR[t];
  return { CUR, PREF, GAP };
}

/** One aspect (1–6): the four allocations per column, keyed by type. */
export function aspectValues(answers: Answers, aspect: number): OcaiScores {
  const cols = { CUR: zero(), PREF: zero() } as Record<OcaiColumn, TypeValues>;
  for (const c of OCAI_COLUMNS) {
    for (const l of OCAI_LETTERS) cols[c][TYPE_BY_LETTER[l]] = num(answers, ocaiKey(aspect, l, c));
  }
  return withGap(cols.CUR, cols.PREF);
}

/** Per respondent: type score = mean over aspects 1–6 (Clan = mean 1A..6A, …). */
export function responseScores(answers: Answers): OcaiScores {
  const per = ocaiAspects.map((a) => aspectValues(answers, a.number));
  const mean = (c: OcaiColumn) => {
    const out = zero();
    for (const t of OCAI_TYPES) out[t] = per.reduce((s, p) => s + p[c][t], 0) / per.length;
    return out;
  };
  return withGap(mean('CUR'), mean('PREF'));
}

function meanOf(list: OcaiScores[]): OcaiScores | null {
  if (list.length === 0) return null;
  const mean = (c: OcaiColumn) => {
    const out = zero();
    for (const t of OCAI_TYPES) out[t] = list.reduce((s, x) => s + x[c][t], 0) / list.length;
    return out;
  };
  return withGap(mean('CUR'), mean('PREF'));
}

/** Mean type scores across respondents; null when there are none. */
export function meanScores(answersList: Answers[]): OcaiScores | null {
  return meanOf(answersList.map(responseScores));
}

/** Mean per aspect across respondents (6 entries); null scores when there are none. */
export function meanAspectScores(
  answersList: Answers[],
): { aspect: number; title: string; scores: OcaiScores | null }[] {
  return ocaiAspects.map((a) => ({
    aspect: a.number,
    title: a.title,
    scores: meanOf(answersList.map((x) => aspectValues(x, a.number))),
  }));
}

const dash = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Dashboard: 2 decimals (decision 2026-12-13). */
export function formatScore(v: number): string {
  return dash.format(v);
}

/** Dashboard gap with explicit sign: "+3,25", "−1,50", "0,00". */
export function formatGap(v: number): string {
  const r = Math.round(v * 100) / 100;
  if (r === 0) return dash.format(0);
  return `${r > 0 ? '+' : '−'}${dash.format(Math.abs(r))}`;
}

/** Export: 4 decimals, dot decimal separator (PRD §7.2). */
export function exportScore(v: number): string {
  return (Math.round(v * 10_000) / 10_000).toFixed(4);
}
