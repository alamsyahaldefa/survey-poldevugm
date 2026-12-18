// OCAI definitions per instrument version, for admin pages, scoring and export of stored
// responses. Not imported by the respondent bundle. V4 and V5 share parts I–III and the 24
// OCAI statements; they differ in the OCAI answer keys, the scale and the derived scores.
//
// Roles: CUR = the "current" column (V4 Aktual, V5 Kondisi Eksisting), PREF = the "expected"
// column (V4 Harapan, V5 Ekspektasi). Scores use roles internally; suffixes are per version.
import v4 from '../../../content/kuesioner_v4.json';
import { INSTRUMENT_VERSION, ocaiAspects, OCAI_LETTERS, ocaiColumnLabels, ocaiKey } from './index';
import { VERSION_OPTIONS } from './versionLabels';

export const INSTRUMENT_VERSIONS = ['V5', 'V4'] as const;
if (VERSION_OPTIONS.map((o) => o.value).join() !== INSTRUMENT_VERSIONS.join()) {
  throw new Error('versionLabels.ts out of step with INSTRUMENT_VERSIONS');
}
export type InstrumentVersion = (typeof INSTRUMENT_VERSIONS)[number];

export const OCAI_ROLES = ['CUR', 'PREF'] as const;
export type OcaiRole = (typeof OCAI_ROLES)[number];

export interface OcaiVersionDef {
  version: InstrumentVersion;
  /** Answer-key and score-column suffix per role. */
  suffix: Record<OcaiRole, string>;
  labels: Record<OcaiRole, string>;
  /** Allowed answer values. */
  min: number;
  max: number;
  /** V5 only: relative profile (normalised per aspect, Σ 4 types = 100). */
  relative: boolean;
  /** The 48 OCAI answer keys, aspect-major, A–D, CUR then PREF role. */
  keys: readonly string[];
}

function def(
  version: InstrumentVersion,
  suffix: Record<OcaiRole, string>,
  labels: Record<OcaiRole, string>,
  min: number,
  max: number,
  relative: boolean,
): OcaiVersionDef {
  const keys = ocaiAspects.flatMap((a) =>
    OCAI_LETTERS.flatMap((l) => OCAI_ROLES.map((r) => ocaiKey(a.number, l, suffix[r]))),
  );
  return { version, suffix, labels, min, max, relative, keys };
}

export const OCAI_VERSIONS: Record<InstrumentVersion, OcaiVersionDef> = {
  V5: def(
    'V5',
    { CUR: 'EKS', PREF: 'EXP' },
    { CUR: ocaiColumnLabels.EKS, PREF: ocaiColumnLabels.EXP },
    1,
    10,
    true,
  ),
  V4: def(
    'V4',
    { CUR: 'CUR', PREF: 'PREF' },
    { CUR: v4.ocaiColumns.CUR, PREF: v4.ocaiColumns.PREF },
    0,
    100,
    false,
  ),
};

if (INSTRUMENT_VERSION !== 'V5') throw new Error('versions.ts: active instrument must be V5');

export const DEFAULT_VERSION: InstrumentVersion = 'V5';

export function isInstrumentVersion(v: unknown): v is InstrumentVersion {
  return typeof v === 'string' && (INSTRUMENT_VERSIONS as readonly string[]).includes(v);
}

/** `?version=` → a known version; anything else → the default (V5). */
export function parseVersion(v: unknown): InstrumentVersion {
  const s = Array.isArray(v) ? v[0] : v;
  return isInstrumentVersion(s) ? s : DEFAULT_VERSION;
}

/** Required note wherever V5 scores are shown or exported (decision 2026-12-18). */
export const V5_SCORE_NOTE =
  'Skor independen 1–10; profil relatif adalah normalisasi deskriptif, bukan skor ipsatif OCAI standar.';
