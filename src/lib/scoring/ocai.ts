// OCAI scores (project rules "Skor OCAI", arch §9). Server only: the single place that turns
// OCAI answers into culture-type scores. Full precision; round only when shown/exported.
//
// Both versions: type score = mean over aspects 1–6 (Clan = 1A..6A, …), GAP = PREF − CUR,
// where CUR/PREF are roles (V4 Aktual/Harapan, V5 Kondisi Eksisting/Ekspektasi).
// V5 adds a relative profile: per aspect, type ÷ sum of the four types in the same column
// × 100, then the mean over aspects (Σ 4 types = 100). A descriptive normalisation, not an
// ipsative OCAI score (decision 2026-12-18).
import 'server-only';
import { OCAI_LETTERS, ocaiAspects, ocaiKey } from '@/lib/instrument';
import {
  OCAI_ROLES,
  OCAI_VERSIONS,
  type InstrumentVersion,
  type OcaiRole,
} from '@/lib/instrument/versions';
import { OCAI_TYPES, TYPE_BY_LETTER, type OcaiType } from './types';

export type Answers = Record<string, unknown>;
export type TypeValues = Record<OcaiType, number>;
export interface ScoreSet {
  CUR: TypeValues;
  PREF: TypeValues;
  /** PREF − CUR */
  GAP: TypeValues;
}
export interface OcaiScores extends ScoreSet {
  /** V5 only: relative profile 0–100. */
  rel?: ScoreSet;
}

const zero = (): TypeValues => ({ Clan: 0, Adhocracy: 0, Market: 0, Hierarchy: 0 });

function num(answers: Answers, key: string): number {
  const v = answers[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`Missing OCAI value ${key}`);
  return v;
}

function withGap(CUR: TypeValues, PREF: TypeValues): ScoreSet {
  const GAP = zero();
  for (const t of OCAI_TYPES) GAP[t] = PREF[t] - CUR[t];
  return { CUR, PREF, GAP };
}

function relative(v: TypeValues): TypeValues {
  const sum = OCAI_TYPES.reduce((s, t) => s + v[t], 0);
  const out = zero();
  if (sum === 0) return out; // impossible on V5 (minimum 1 each); guards bad data
  for (const t of OCAI_TYPES) out[t] = (v[t] / sum) * 100;
  return out;
}

/** One aspect (1–6): the four values per role, keyed by type (+ relative on V5). */
export function aspectValues(
  answers: Answers,
  aspect: number,
  version: InstrumentVersion = 'V5',
): OcaiScores {
  const def = OCAI_VERSIONS[version];
  const cols = { CUR: zero(), PREF: zero() } as Record<OcaiRole, TypeValues>;
  for (const r of OCAI_ROLES) {
    for (const l of OCAI_LETTERS) {
      cols[r][TYPE_BY_LETTER[l]] = num(answers, ocaiKey(aspect, l, def.suffix[r]));
    }
  }
  const out: OcaiScores = withGap(cols.CUR, cols.PREF);
  if (def.relative) out.rel = withGap(relative(cols.CUR), relative(cols.PREF));
  return out;
}

function meanSet(list: ScoreSet[]): ScoreSet {
  const mean = (r: OcaiRole) => {
    const out = zero();
    for (const t of OCAI_TYPES) out[t] = list.reduce((s, x) => s + x[r][t], 0) / list.length;
    return out;
  };
  return withGap(mean('CUR'), mean('PREF'));
}

function meanOf(list: OcaiScores[]): OcaiScores | null {
  if (list.length === 0) return null;
  const out: OcaiScores = meanSet(list);
  if (list.every((x) => x.rel)) out.rel = meanSet(list.map((x) => x.rel!));
  return out;
}

/** Per respondent: mean over aspects 1–6. */
export function responseScores(answers: Answers, version: InstrumentVersion = 'V5'): OcaiScores {
  return meanOf(ocaiAspects.map((a) => aspectValues(answers, a.number, version)))!;
}

/** Mean type scores across respondents (one version only); null when there are none. */
export function meanScores(
  answersList: Answers[],
  version: InstrumentVersion = 'V5',
): OcaiScores | null {
  return meanOf(answersList.map((a) => responseScores(a, version)));
}

/** Mean per aspect across respondents (6 entries); null scores when there are none. */
export function meanAspectScores(
  answersList: Answers[],
  version: InstrumentVersion = 'V5',
): { aspect: number; title: string; scores: OcaiScores | null }[] {
  return ocaiAspects.map((a) => ({
    aspect: a.number,
    title: a.title,
    scores: meanOf(answersList.map((x) => aspectValues(x, a.number, version))),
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
